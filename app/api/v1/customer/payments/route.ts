import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { pgPostDoubleEntryJournal } from "@/lib/db/repositories/core-banking";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { badRequest, notFound, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";

const paymentActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("TRANSFER"),
    fromAccountNumber: z.string().trim().min(4).max(32),
    toAccountNumber: z.string().trim().min(4).max(32),
    amountPaise: z.coerce.number().int().positive().max(100_000_000_000),
    channel: z.enum(["INTERNAL", "NEFT", "RTGS", "IMPS", "UPI"]).default("IMPS"),
    narration: z.string().trim().min(2).max(160).default("Funds transfer"),
    idempotencyKey: z.string().trim().min(4).max(128).optional(),
  }),
  z.object({
    action: z.literal("ADD_BENEFICIARY"),
    name: z.string().trim().min(2).max(120),
    accountNumber: z.string().trim().min(4).max(32),
    ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/),
    bankName: z.string().trim().min(2).max(120),
    category: z.enum(["INTERNAL", "EXTERNAL", "UPI"]).default("EXTERNAL"),
  }),
  z.object({
    action: z.literal("CREATE_UPI"),
    upiId: z.string().trim().toLowerCase().min(5).max(96),
    linkedAccountId: z.string().uuid(),
    dailyLimitPaise: z.coerce.number().int().positive().max(100_000_000).default(10_000_000),
  }),
]);

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Payments unavailable");

  try {
    const data = await withTenant(tenantId, async (client) => {
      const custRes = await client.query<{ customer_id: string }>(
        `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      const customerId = custRes.rows[0]?.customer_id;
      if (!customerId) {
        return { accounts: [], beneficiaries: [], upiProfiles: [], fastags: [], recentTransfers: [] };
      }

      const [accounts, beneficiaries, upiProfiles, fastags, transfers] = await Promise.all([
        client.query<{ id: string; account_number: string; ifsc: string; ledger_balance_paise: string; status: string }>(
          `SELECT id, account_number, ifsc, ledger_balance_paise, status
             FROM public.bank_accounts WHERE tenant_id = $1 AND customer_id = $2 ORDER BY opened_at DESC`,
          [tenantId, customerId],
        ),
        client.query<{
          id: string;
          name: string;
          account_number: string;
          ifsc: string;
          bank_name: string;
          category: string;
          daily_limit_paise: string;
          cooling_off_ends_at: Date;
        }>(
          `SELECT id, name, account_number, ifsc, bank_name, category, daily_limit_paise, cooling_off_ends_at
             FROM public.beneficiaries WHERE tenant_id = $1 AND customer_id = $2 ORDER BY created_at DESC`,
          [tenantId, customerId],
        ),
        client.query<{ id: string; upi_id: string; linked_account_id: string; enabled: boolean; daily_limit_paise: string }>(
          `SELECT id, upi_id, linked_account_id, enabled, daily_limit_paise
             FROM public.upi_profiles WHERE tenant_id = $1 AND customer_id = $2`,
          [tenantId, customerId],
        ),
        client.query<{
          id: string;
          tag_id: string;
          vehicle_number: string;
          vehicle_class: string;
          balance_paise: string;
          status: string;
        }>(
          `SELECT id, tag_id, vehicle_number, vehicle_class, balance_paise, status
             FROM public.fastag_wallets WHERE tenant_id = $1 AND customer_id = $2`,
          [tenantId, customerId],
        ),
        client.query<{
          id: string;
          reference: string;
          channel: string;
          narration: string;
          posted_at: Date;
          debit_paise: string;
          credit_paise: string;
        }>(
          `SELECT j.id, j.reference, j.channel, j.narration, j.posted_at, l.debit_paise, l.credit_paise
             FROM public.journal_lines l
             JOIN public.journal_entries j ON j.tenant_id = l.tenant_id AND j.id = l.journal_id
             JOIN public.bank_accounts a ON a.tenant_id = l.tenant_id AND a.account_number = l.account_number
            WHERE l.tenant_id = $1 AND a.customer_id = $2
            ORDER BY j.posted_at DESC LIMIT 15`,
          [tenantId, customerId],
        ),
      ]);

      return {
        accounts: accounts.rows.map((a) => ({
          id: a.id,
          accountNumber: a.account_number,
          ifsc: a.ifsc,
          balancePaise: Number(a.ledger_balance_paise),
          status: a.status,
        })),
        beneficiaries: beneficiaries.rows.map((b) => ({
          id: b.id,
          name: b.name,
          accountNumber: b.account_number,
          ifsc: b.ifsc,
          bankName: b.bank_name,
          category: b.category,
          dailyLimitPaise: Number(b.daily_limit_paise),
          coolingOffEndsAt: b.cooling_off_ends_at instanceof Date ? b.cooling_off_ends_at.toISOString() : String(b.cooling_off_ends_at),
        })),
        upiProfiles: upiProfiles.rows.map((u) => ({
          id: u.id,
          upiId: u.upi_id,
          linkedAccountId: u.linked_account_id,
          enabled: u.enabled,
          dailyLimitPaise: Number(u.daily_limit_paise),
        })),
        fastags: fastags.rows.map((f) => ({
          id: f.id,
          tagId: f.tag_id,
          vehicleNumber: f.vehicle_number,
          vehicleClass: f.vehicle_class,
          balancePaise: Number(f.balance_paise),
          status: f.status,
        })),
        recentTransfers: transfers.rows.map((t) => ({
          id: t.id,
          reference: t.reference,
          channel: t.channel,
          narration: t.narration,
          debitPaise: Number(t.debit_paise),
          creditPaise: Number(t.credit_paise),
          postedAt: t.posted_at instanceof Date ? t.posted_at.toISOString() : String(t.posted_at),
        })),
      };
    });
    return NextResponse.json(data);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load payments data");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Payment request unavailable");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = paymentActionSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Payment request is invalid.", validationErrors(parsed.error.issues));
  }
  const payload = parsed.data;
  const actor = auditActor(auth.session);

  try {
    if (payload.action === "ADD_BENEFICIARY") {
      const created = await withTenant(tenantId, async (client) => {
        const cust = await client.query<{ customer_id: string }>(
          `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
          [tenantId, auth.session.userId],
        );
        const customerId = cust.rows[0]?.customer_id;
        if (!customerId) return null;

        const res = await client.query<{ id: string; name: string }>(
          `INSERT INTO public.beneficiaries
             (tenant_id, customer_id, name, account_number, ifsc, bank_name, category, cooling_off_ends_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7, now() + interval '4 hours')
           RETURNING id, name`,
          [tenantId, customerId, payload.name, payload.accountNumber, payload.ifsc, payload.bankName, payload.category],
        );
        await writeAuditEvent(client, tenantId, actor, "PAYMENT.BENEFICIARY_ADDED", "BENEFICIARY", res.rows[0].id, {
          ifsc: payload.ifsc,
        });
        return res.rows[0];
      });
      if (!created) return notFound("Customer record not found.");
      return NextResponse.json({ ok: true, beneficiary: created }, { status: 201 });
    }

    if (payload.action === "CREATE_UPI") {
      const created = await withTenant(tenantId, async (client) => {
        const cust = await client.query<{ customer_id: string }>(
          `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
          [tenantId, auth.session.userId],
        );
        const customerId = cust.rows[0]?.customer_id;
        if (!customerId) return { kind: "no_customer" as const };
        const ownedAcct = await client.query(
          `SELECT id FROM public.bank_accounts WHERE tenant_id = $1 AND id = $2 AND customer_id = $3 LIMIT 1`,
          [tenantId, payload.linkedAccountId, customerId],
        );
        if ((ownedAcct.rowCount ?? 0) === 0) return { kind: "forbidden_account" as const };
        const res = await client.query<{ id: string; upi_id: string }>(
          `INSERT INTO public.upi_profiles (tenant_id, customer_id, upi_id, linked_account_id, enabled, daily_limit_paise)
           VALUES ($1,$2,$3,$4,true,$5) RETURNING id, upi_id`,
          [tenantId, customerId, payload.upiId, payload.linkedAccountId, payload.dailyLimitPaise],
        );
        return { kind: "ok" as const, upi: res.rows[0] };
      });
      if (created.kind === "no_customer") return notFound("Customer record not found.");
      if (created.kind === "forbidden_account") return badRequest("Linked account does not belong to your profile.");
      return NextResponse.json({ ok: true, upi: created.upi }, { status: 201 });
    }

    // TRANSFER (verify source account ownership strictly)
    const ownership = await withTenant(tenantId, async (client) => {
      const res = await client.query<{ home_branch_id: string; account_number: string }>(
        `SELECT a.home_branch_id, a.account_number
           FROM public.bank_accounts a
           JOIN banking.customers c ON c.tenant_id = a.tenant_id AND c.customer_id = a.customer_id
          WHERE a.tenant_id = $1 AND a.account_number = $2 AND c.user_id = $3
          LIMIT 1`,
        [tenantId, payload.fromAccountNumber, auth.session.userId],
      );
      return res.rows[0] ?? null;
    });
    if (!ownership) {
      return badRequest("Source account does not belong to your profile.");
    }

    const journal = await pgPostDoubleEntryJournal({
      tenantId,
      branchId: ownership.home_branch_id,
      idempotencyKey: payload.idempotencyKey ?? `TRF-${randomUUID()}`,
      channel: payload.channel,
      narration: payload.narration,
      postedBy: actor.actorName,
      lines: [
        { ledgerAccountCode: "2001", accountNumber: payload.fromAccountNumber, debitPaise: payload.amountPaise, creditPaise: 0 },
        { ledgerAccountCode: "2001", accountNumber: payload.toAccountNumber, debitPaise: 0, creditPaise: payload.amountPaise },
      ],
    });
    return NextResponse.json({ ok: true, journal }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to process payment request");
  }
}
