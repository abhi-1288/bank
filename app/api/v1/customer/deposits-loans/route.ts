import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { pgPostDoubleEntryJournal } from "@/lib/db/repositories/core-banking";
import { calculateFdMaturityPaise, calculateLoanEmiPaise, calculateRdMaturityPaise } from "@/lib/bank-engine/math";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { badRequest, notFound, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("OPEN_DEPOSIT"),
    accountId: z.string().uuid(),
    type: z.enum(["FD", "RD"]),
    amountPaise: z.coerce.number().int().positive().max(100_000_000_000),
    tenureMonths: z.coerce.number().int().min(3).max(120),
    payoutMode: z.enum(["CUMULATIVE", "NON_CUMULATIVE"]).default("CUMULATIVE"),
  }),
  z.object({
    action: z.literal("APPLY_LOAN"),
    linkedAccountId: z.string().uuid(),
    productName: z.string().trim().min(2).max(120),
    principalPaise: z.coerce.number().int().positive().max(100_000_000_000),
    tenureMonths: z.coerce.number().int().min(6).max(360),
    interestRateBps: z.coerce.number().int().min(100).max(4000).default(950),
  }),
]);

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Deposits & Loans unavailable");

  try {
    const data = await withTenant(tenantId, async (client) => {
      const custRes = await client.query<{ customer_id: string }>(
        `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      const customerId = custRes.rows[0]?.customer_id;
      if (!customerId) return { accounts: [], deposits: [], loans: [] };

      const [accounts, deposits, loans] = await Promise.all([
        client.query<{ id: string; account_number: string; ledger_balance_paise: string }>(
          `SELECT id, account_number, ledger_balance_paise
             FROM public.bank_accounts WHERE tenant_id = $1 AND customer_id = $2 AND status = 'ACTIVE'`,
          [tenantId, customerId],
        ),
        client.query<{
          id: string;
          type: string;
          certificate_no: string;
          principal_or_installment_paise: string;
          tenure_months: number;
          interest_rate_bps: number;
          payout_mode: string;
          maturity_date: Date | string;
          maturity_amount_paise: string;
          status: string;
        }>(
          `SELECT id, type, certificate_no, principal_or_installment_paise, tenure_months,
                  interest_rate_bps, payout_mode, maturity_date, maturity_amount_paise, status
             FROM public.deposits WHERE tenant_id = $1 AND customer_id = $2 ORDER BY created_at DESC`,
          [tenantId, customerId],
        ),
        client.query<{
          id: string;
          loan_no: string;
          product_name: string;
          principal_paise: string;
          outstanding_paise: string;
          interest_rate_bps: number;
          tenure_months: number;
          emi_paise: string;
          status: string;
        }>(
          `SELECT id, loan_no, product_name, principal_paise, outstanding_paise,
                  interest_rate_bps, tenure_months, emi_paise, status
             FROM public.loans WHERE tenant_id = $1 AND customer_id = $2 ORDER BY created_at DESC`,
          [tenantId, customerId],
        ),
      ]);

      return {
        accounts: accounts.rows.map((a) => ({
          id: a.id,
          accountNumber: a.account_number,
          balancePaise: Number(a.ledger_balance_paise),
        })),
        deposits: deposits.rows.map((d) => ({
          id: d.id,
          type: d.type,
          certificateNo: d.certificate_no,
          amountPaise: Number(d.principal_or_installment_paise),
          tenureMonths: d.tenure_months,
          interestRateBps: d.interest_rate_bps,
          payoutMode: d.payout_mode,
          maturityDate: String(d.maturity_date),
          maturityAmountPaise: Number(d.maturity_amount_paise),
          status: d.status,
        })),
        loans: loans.rows.map((l) => ({
          id: l.id,
          loanNo: l.loan_no,
          productName: l.product_name,
          principalPaise: Number(l.principal_paise),
          outstandingPaise: Number(l.outstanding_paise),
          interestRateBps: l.interest_rate_bps,
          tenureMonths: l.tenure_months,
          emiPaise: Number(l.emi_paise),
          status: l.status,
        })),
      };
    });
    return NextResponse.json(data);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load deposits and loans");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Request unavailable");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Invalid request payload.", validationErrors(parsed.error.issues));
  }
  const payload = parsed.data;
  const actor = auditActor(auth.session);

  try {
    if (payload.action === "OPEN_DEPOSIT") {
      const rateBps = payload.type === "FD" ? 710 : 680;
      const calc =
        payload.type === "FD"
          ? calculateFdMaturityPaise(payload.amountPaise, rateBps, payload.tenureMonths, payload.payoutMode)
          : calculateRdMaturityPaise(payload.amountPaise, rateBps, payload.tenureMonths);
      const maturityDate = new Date();
      maturityDate.setMonth(maturityDate.getMonth() + payload.tenureMonths);
      const certNo = `${payload.type}-${randomUUID().slice(0, 8).toUpperCase()}`;

      const result = await withTenant(tenantId, async (client) => {
        const cust = await client.query<{ customer_id: string }>(
          `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
          [tenantId, auth.session.userId],
        );
        const customerId = cust.rows[0]?.customer_id;
        if (!customerId) return null;

        const acct = await client.query<{
          id: string;
          account_number: string;
          home_branch_id: string;
          ledger_balance_paise: string;
          hold_balance_paise: string;
          lien_balance_paise: string;
          freeze_mode: string;
        }>(
          `SELECT id, account_number, home_branch_id, ledger_balance_paise,
                  hold_balance_paise, lien_balance_paise, freeze_mode
             FROM public.bank_accounts
            WHERE tenant_id = $1 AND id = $2 AND customer_id = $3 AND status = 'ACTIVE'
            FOR UPDATE`,
          [tenantId, payload.accountId, customerId],
        );
        const sourceAccount = acct.rows[0];
        if (!sourceAccount) return { kind: "forbidden" as const };

        if (sourceAccount.freeze_mode === "DEBIT_FREEZE" || sourceAccount.freeze_mode === "FULL_FREEZE") {
          return { kind: "frozen" as const };
        }
        const availablePaise =
          BigInt(sourceAccount.ledger_balance_paise) -
          BigInt(sourceAccount.hold_balance_paise) -
          BigInt(sourceAccount.lien_balance_paise);
        if (BigInt(payload.amountPaise) > availablePaise) {
          return { kind: "insufficient_funds" as const };
        }

        const inserted = await client.query<{ id: string; certificate_no: string }>(
          `INSERT INTO public.deposits
             (tenant_id, customer_id, account_id, type, certificate_no, principal_or_installment_paise,
              tenure_months, interest_rate_bps, payout_mode, maturity_date, maturity_amount_paise, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'ACTIVE')
           RETURNING id, certificate_no`,
          [
            tenantId,
            customerId,
            payload.accountId,
            payload.type,
            certNo,
            payload.amountPaise,
            payload.tenureMonths,
            rateBps,
            payload.payoutMode,
            maturityDate.toISOString().slice(0, 10),
            calc.maturityAmountPaise,
          ],
        );
        const journal = await pgPostDoubleEntryJournal({
          client,
          tenantId,
          branchId: sourceAccount.home_branch_id,
          idempotencyKey: `deposit-opening:${inserted.rows[0].id}`,
          channel: "INTERNAL",
          narration:
            payload.type === "RD"
              ? `RD first installment from ${sourceAccount.account_number} · ${certNo}`
              : `FD principal from ${sourceAccount.account_number} · ${certNo}`,
          postedBy: actor.actorName,
          lines: [
            {
              ledgerAccountCode: "2001",
              accountNumber: sourceAccount.account_number,
              debitPaise: payload.amountPaise,
              creditPaise: 0,
            },
            {
              ledgerAccountCode: "2002",
              debitPaise: 0,
              creditPaise: payload.amountPaise,
            },
          ],
        });
        await writeAuditEvent(client, tenantId, actor, `DEPOSIT.${payload.type}_OPENED`, "DEPOSIT", inserted.rows[0].id, {
          amountPaise: payload.amountPaise,
          maturityAmountPaise: calc.maturityAmountPaise,
        });
        return { kind: "ok" as const, deposit: inserted.rows[0], journal };
      });
      if (!result) return notFound("Customer profile not found.");
      if (result.kind === "forbidden") return badRequest("Active source account does not belong to your profile.");
      if (result.kind === "frozen") return badRequest("The source account is frozen and cannot be debited.");
      if (result.kind === "insufficient_funds") return badRequest("Insufficient available balance for this deposit.");
      return NextResponse.json({ ok: true, ...result }, { status: 201 });
    }

    const loanCalc = calculateLoanEmiPaise(payload.principalPaise, payload.interestRateBps, payload.tenureMonths);
    const loanNo = `LN-${randomUUID().slice(0, 8).toUpperCase()}`;

    const result = await withTenant(tenantId, async (client) => {
      const cust = await client.query<{ customer_id: string }>(
        `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      const customerId = cust.rows[0]?.customer_id;
      if (!customerId) return null;

      const acct = await client.query(
        `SELECT id FROM public.bank_accounts WHERE tenant_id = $1 AND id = $2 AND customer_id = $3 LIMIT 1`,
        [tenantId, payload.linkedAccountId, customerId],
      );
      if ((acct.rowCount ?? 0) === 0) return { forbidden: true as const };

      const inserted = await client.query<{ id: string; loan_no: string }>(
        `INSERT INTO public.loans
           (tenant_id, customer_id, linked_account_id, loan_no, product_name, principal_paise,
            outstanding_paise, interest_rate_bps, tenure_months, emi_paise, status)
         VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8,$9,'APPLIED')
         RETURNING id, loan_no`,
        [
          tenantId,
          customerId,
          payload.linkedAccountId,
          loanNo,
          payload.productName,
          payload.principalPaise,
          payload.interestRateBps,
          payload.tenureMonths,
          loanCalc.emiPaise,
        ],
      );
      await writeAuditEvent(client, tenantId, actor, "LOAN.APPLIED", "LOAN", inserted.rows[0].id, {
        principalPaise: payload.principalPaise,
        emiPaise: loanCalc.emiPaise,
      });
      return inserted.rows[0];
    });
    if (!result) return notFound("Customer profile not found.");
    if ("forbidden" in result) return badRequest("Account does not belong to your profile.");
    return NextResponse.json({ ok: true, loan: result }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to process deposit or loan request");
  }
}
