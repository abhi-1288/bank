import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { pgPostDoubleEntryJournal } from "@/lib/db/repositories/core-banking";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { badRequest, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";

const cashActionSchema = z.object({
  action: z.enum(["DEPOSIT", "WITHDRAWAL"]),
  accountNumber: z.string().trim().min(4).max(32),
  amountPaise: z.coerce.number().int().positive().max(100_000_000_000),
  narration: z.string().trim().min(2).max(200).default("Branch counter cash transaction"),
  idempotencyKey: z.string().trim().min(4).max(128),
});

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.cash.manage");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Cash drawer unavailable");

  try {
    const payload = await withTenant(tenantId, async (client) => {
      const emp = await client.query<{ branch_id: string | null }>(
        `SELECT branch_id FROM banking.employees WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      const branchId = emp.rows[0]?.branch_id ?? null;
      const scopeBranch = branchId ?? "00000000-0000-0000-0000-000000000000";

      const [tills, accounts, recent] = await Promise.all([
        client.query<{
          id: string;
          teller_name: string;
          opening_balance_paise: string;
          receipts_paise: string;
          payments_paise: string;
          closing_balance_paise: string;
          shortage_excess_paise: string;
          status: string;
          updated_at: Date;
        }>(
          `SELECT id, teller_name, opening_balance_paise, receipts_paise, payments_paise,
                  closing_balance_paise, shortage_excess_paise, status, updated_at
             FROM public.cash_tills
            WHERE tenant_id = $1 AND ($2::uuid IS NULL OR branch_id = $2)
            ORDER BY updated_at DESC LIMIT 20`,
          [tenantId, auth.session.portal === "BRANCH" ? scopeBranch : null],
        ),
        client.query<{
          id: string;
          account_number: string;
          ledger_balance_paise: string;
          status: string;
          customer_name: string | null;
        }>(
          `SELECT a.id, a.account_number, a.ledger_balance_paise, a.status, c.full_name AS customer_name
             FROM public.bank_accounts a
             LEFT JOIN banking.customers c ON c.tenant_id = a.tenant_id AND c.customer_id = a.customer_id
            WHERE a.tenant_id = $1 AND ($2::uuid IS NULL OR a.home_branch_id = $2) AND a.status = 'ACTIVE'
            ORDER BY a.opened_at DESC LIMIT 50`,
          [tenantId, auth.session.portal === "BRANCH" ? scopeBranch : null],
        ),
        client.query<{
          id: string;
          reference: string;
          channel: string;
          narration: string;
          posted_by: string;
          posted_at: Date;
          status: string;
          amount_paise: string;
        }>(
          `SELECT j.id, j.reference, j.channel, j.narration, j.posted_by, j.posted_at, j.status,
                  coalesce((SELECT sum(l.debit_paise) FROM public.journal_lines l WHERE l.tenant_id = j.tenant_id AND l.journal_id = j.id), 0)::text AS amount_paise
             FROM public.journal_entries j
            WHERE j.tenant_id = $1
              AND j.channel = 'CASH'
              AND ($2::uuid IS NULL OR j.branch_id = $2)
            ORDER BY j.posted_at DESC LIMIT 20`,
          [tenantId, auth.session.portal === "BRANCH" ? scopeBranch : null],
        ),
      ]);

      return {
        branchId,
        tills: tills.rows.map((t) => ({
          id: t.id,
          tellerName: t.teller_name,
          openingBalancePaise: Number(t.opening_balance_paise),
          receiptsPaise: Number(t.receipts_paise),
          paymentsPaise: Number(t.payments_paise),
          closingBalancePaise: Number(t.closing_balance_paise),
          shortageExcessPaise: Number(t.shortage_excess_paise),
          status: t.status,
          updatedAt: t.updated_at instanceof Date ? t.updated_at.toISOString() : String(t.updated_at),
        })),
        accounts: accounts.rows.map((a) => ({
          id: a.id,
          accountNumber: a.account_number,
          balancePaise: Number(a.ledger_balance_paise),
          status: a.status,
          customerName: a.customer_name ?? "Customer",
        })),
        recentCashJournals: recent.rows.map((r) => ({
          id: r.id,
          reference: r.reference,
          channel: r.channel,
          narration: r.narration,
          postedBy: r.posted_by,
          status: r.status,
          amountPaise: Number(r.amount_paise),
          postedAt: r.posted_at instanceof Date ? r.posted_at.toISOString() : String(r.posted_at),
        })),
      };
    });
    return NextResponse.json(payload);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load teller cash workspace");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.cash.manage");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Cash transaction unavailable");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = cashActionSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Cash transaction payload is invalid.", validationErrors(parsed.error.issues));
  }

  const d = parsed.data;
  const actor = auditActor(auth.session);
  try {
    const branchId = await withTenant(tenantId, async (client) => {
      const emp = await client.query<{ branch_id: string | null }>(
        `SELECT branch_id FROM banking.employees WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      if (emp.rows[0]?.branch_id) return emp.rows[0].branch_id;
      const acct = await client.query<{ home_branch_id: string }>(
        `SELECT home_branch_id FROM public.bank_accounts WHERE tenant_id = $1 AND account_number = $2 LIMIT 1`,
        [tenantId, d.accountNumber],
      );
      return acct.rows[0]?.home_branch_id ?? null;
    });
    if (!branchId) {
      return badRequest("Unable to determine branch context for this cash transaction.");
    }

    const lines =
      d.action === "DEPOSIT"
        ? [
            { ledgerAccountCode: "1001", debitPaise: d.amountPaise, creditPaise: 0 },
            { ledgerAccountCode: "2001", accountNumber: d.accountNumber, debitPaise: 0, creditPaise: d.amountPaise },
          ]
        : [
            { ledgerAccountCode: "2001", accountNumber: d.accountNumber, debitPaise: d.amountPaise, creditPaise: 0 },
            { ledgerAccountCode: "1001", debitPaise: 0, creditPaise: d.amountPaise },
          ];

    const journal = await pgPostDoubleEntryJournal({
      tenantId,
      branchId,
      idempotencyKey: d.idempotencyKey,
      channel: "CASH",
      narration: d.narration,
      postedBy: actor.actorName,
      lines,
    });

    if (!journal.duplicate) {
      await withTenant(tenantId, async (client) => {
        if (d.action === "DEPOSIT") {
          await client.query(
            `UPDATE public.cash_tills
                SET receipts_paise = receipts_paise + $3,
                    closing_balance_paise = closing_balance_paise + $3,
                    updated_at = now()
              WHERE tenant_id = $1 AND branch_id = $2 AND status = 'OPEN'`,
            [tenantId, branchId, d.amountPaise],
          );
        } else {
          await client.query(
            `UPDATE public.cash_tills
                SET payments_paise = payments_paise + $3,
                    closing_balance_paise = closing_balance_paise - $3,
                    updated_at = now()
              WHERE tenant_id = $1 AND branch_id = $2 AND status = 'OPEN'`,
            [tenantId, branchId, d.amountPaise],
          );
        }
        await writeAuditEvent(client, tenantId, actor, `CASH.${d.action}`, "ACCOUNT", d.accountNumber, {
          amountPaise: d.amountPaise,
          reference: journal.reference,
        });
      });
    }

    return NextResponse.json({ ok: true, journal }, { status: journal.duplicate ? 200 : 201 });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to post cash transaction");
  }
}
