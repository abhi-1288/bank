import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { pgPostDoubleEntryJournal } from "@/lib/db/repositories/core-banking";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { badRequest, notFound, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";

const reverseSchema = z.object({
  journalId: z.string().uuid(),
  reason: z.string().trim().min(5).max(300),
});

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "reports.view");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "General ledger unavailable");

  try {
    const payload = await withTenant(tenantId, async (client) => {
      const [accountsRes, journalsRes] = await Promise.all([
        client.query<{
          id: string;
          code: string;
          name: string;
          type: string;
          balance_paise: string;
        }>(
          `SELECT id, code, name, type, balance_paise
             FROM public.ledger_accounts
            WHERE tenant_id = $1
            ORDER BY code ASC`,
          [tenantId],
        ),
        client.query<{
          id: string;
          branch_id: string | null;
          reference: string;
          channel: string;
          narration: string;
          posted_by: string;
          posted_at: Date;
          status: string;
          reversal_of_id: string | null;
          lines: Array<{
            ledgerAccountCode: string;
            accountNumber: string | null;
            debitPaise: number;
            creditPaise: number;
          }>;
        }>(
          `SELECT j.id, j.branch_id, j.reference, j.channel, j.narration, j.posted_by, j.posted_at,
                  j.status, j.reversal_of_id,
                  coalesce((
                    SELECT json_agg(json_build_object(
                      'ledgerAccountCode', l.ledger_account_code,
                      'accountNumber', l.account_number,
                      'debitPaise', l.debit_paise::bigint,
                      'creditPaise', l.credit_paise::bigint
                    ))
                    FROM public.journal_lines l
                    WHERE l.tenant_id = j.tenant_id AND l.journal_id = j.id
                  ), '[]'::json) AS lines
             FROM public.journal_entries j
            WHERE j.tenant_id = $1
            ORDER BY j.posted_at DESC
            LIMIT 50`,
          [tenantId],
        ),
      ]);

      return {
        ledgerAccounts: accountsRes.rows.map((a) => ({
          id: a.id,
          code: a.code,
          name: a.name,
          type: a.type,
          balancePaise: Number(a.balance_paise),
        })),
        journals: journalsRes.rows.map((j) => ({
          id: j.id,
          branchId: j.branch_id,
          reference: j.reference,
          channel: j.channel,
          narration: j.narration,
          postedBy: j.posted_by,
          postedAt: j.posted_at instanceof Date ? j.posted_at.toISOString() : String(j.posted_at),
          status: j.status,
          reversalOfId: j.reversal_of_id,
          lines: j.lines,
        })),
      };
    });
    return NextResponse.json(payload);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load general ledger");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.transaction.reverse");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Reversal unavailable");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = reverseSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Reversal payload is invalid.", validationErrors(parsed.error.issues));
  }

  const actor = auditActor(auth.session);
  try {
    const original = await withTenant(tenantId, async (client) => {
      const j = await client.query<{
        id: string;
        branch_id: string | null;
        reference: string;
        status: string;
      }>(
        `SELECT id, branch_id, reference, status FROM public.journal_entries WHERE tenant_id = $1 AND id = $2 LIMIT 1`,
        [tenantId, parsed.data.journalId],
      );
      if (!j.rows[0]) return null;
      const lines = await client.query<{
        ledger_account_code: string;
        account_number: string | null;
        debit_paise: string;
        credit_paise: string;
      }>(
        `SELECT ledger_account_code, account_number, debit_paise, credit_paise
           FROM public.journal_lines
          WHERE tenant_id = $1 AND journal_id = $2`,
        [tenantId, parsed.data.journalId],
      );
      return { journal: j.rows[0], lines: lines.rows };
    });

    if (!original) return notFound("Journal entry not found.");
    if (original.journal.status === "REVERSED") {
      return badRequest("This journal entry has already been reversed.");
    }
    if (original.lines.length < 2) {
      return badRequest("Original journal entry has insufficient lines for compensating reversal.");
    }

    const invertedLines = original.lines.map((l) => ({
      ledgerAccountCode: l.ledger_account_code,
      accountNumber: l.account_number ?? undefined,
      debitPaise: Number(l.credit_paise),
      creditPaise: Number(l.debit_paise),
    }));

    const reversal = await pgPostDoubleEntryJournal({
      tenantId,
      branchId: original.journal.branch_id ?? "00000000-0000-0000-0000-000000000000",
      idempotencyKey: `REV-${original.journal.id}-${randomUUID().slice(0, 8)}`,
      channel: "REVERSAL",
      narration: `Reversal of ${original.journal.reference}: ${parsed.data.reason}`,
      postedBy: actor.actorName,
      lines: invertedLines,
    });

    await withTenant(tenantId, async (client) => {
      await client.query(
        `UPDATE public.journal_entries SET status = 'REVERSED' WHERE tenant_id = $1 AND id = $2`,
        [tenantId, original.journal.id],
      );
      await client.query(
        `UPDATE public.journal_entries SET reversal_of_id = $3 WHERE tenant_id = $1 AND id = $2`,
        [tenantId, reversal.journalId, original.journal.id],
      );
      await writeAuditEvent(client, tenantId, actor, "LEDGER.JOURNAL_REVERSED", "JOURNAL", original.journal.id, {
        originalReference: original.journal.reference,
        reversalReference: reversal.reference,
        reason: parsed.data.reason,
      });
    });

    return NextResponse.json({ ok: true, reversal }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to reverse journal entry");
  }
}
