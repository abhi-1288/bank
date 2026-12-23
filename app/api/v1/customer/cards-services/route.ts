import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { badRequest, notFound, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";

const cardServiceSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("UPDATE_CARD_CONTROLS"),
    cardId: z.string().uuid(),
    onlineEnabled: z.boolean(),
    internationalEnabled: z.boolean(),
    dailyLimitPaise: z.coerce.number().int().min(100000).max(50_000_000),
  }),
  z.object({
    action: z.literal("BLOCK_CARD"),
    cardId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("REQUEST_GREEN_PIN"),
    cardId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("REQUEST_CHEQUE_BOOK"),
    accountId: z.string().uuid(),
    leaves: z.coerce.number().int().refine((v) => v === 20 || v === 50 || v === 100, "Choose 20, 50, or 100 leaves"),
  }),
]);

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Cards & services unavailable");

  try {
    const data = await withTenant(tenantId, async (client) => {
      const custRes = await client.query<{ customer_id: string }>(
        `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      const customerId = custRes.rows[0]?.customer_id;
      if (!customerId) return { accounts: [], cards: [], chequeBooks: [], demandDrafts: [] };

      const [accounts, cards, chequeBooks, demandDrafts] = await Promise.all([
        client.query<{ id: string; account_number: string }>(
          `SELECT id, account_number FROM public.bank_accounts WHERE tenant_id = $1 AND customer_id = $2`,
          [tenantId, customerId],
        ),
        client.query<{
          id: string;
          type: string;
          masked_number: string;
          network: string;
          status: string;
          online_enabled: boolean;
          international_enabled: boolean;
          daily_limit_paise: string;
          green_pin_requested_at: Date | null;
        }>(
          `SELECT id, type, masked_number, network, status, online_enabled, international_enabled,
                  daily_limit_paise, green_pin_requested_at
             FROM public.cards WHERE tenant_id = $1 AND customer_id = $2`,
          [tenantId, customerId],
        ),
        client.query<{
          id: string;
          start_serial: number;
          end_serial: number;
          leaves_used: number;
          status: string;
          requested_at: Date;
        }>(
          `SELECT id, start_serial, end_serial, leaves_used, status, requested_at
             FROM public.cheque_books WHERE tenant_id = $1 AND customer_id = $2 ORDER BY requested_at DESC`,
          [tenantId, customerId],
        ),
        client.query<{
          id: string;
          draft_no: string;
          draft_type: string;
          beneficiary_name: string;
          amount_paise: string;
          status: string;
          created_at: Date;
        }>(
          `SELECT id, draft_no, draft_type, beneficiary_name, amount_paise, status, created_at
             FROM public.demand_drafts WHERE tenant_id = $1 AND customer_id = $2 ORDER BY created_at DESC`,
          [tenantId, customerId],
        ),
      ]);

      return {
        accounts: accounts.rows.map((a) => ({ id: a.id, accountNumber: a.account_number })),
        cards: cards.rows.map((c) => ({
          id: c.id,
          type: c.type,
          maskedNumber: c.masked_number,
          network: c.network,
          status: c.status,
          onlineEnabled: c.online_enabled,
          internationalEnabled: c.international_enabled,
          dailyLimitPaise: Number(c.daily_limit_paise),
          greenPinRequestedAt: c.green_pin_requested_at instanceof Date ? c.green_pin_requested_at.toISOString() : null,
        })),
        chequeBooks: chequeBooks.rows.map((b) => ({
          id: b.id,
          startSerial: b.start_serial,
          endSerial: b.end_serial,
          leavesUsed: b.leaves_used,
          status: b.status,
          requestedAt: b.requested_at instanceof Date ? b.requested_at.toISOString() : String(b.requested_at),
        })),
        demandDrafts: demandDrafts.rows.map((d) => ({
          id: d.id,
          draftNo: d.draft_no,
          draftType: d.draft_type,
          beneficiaryName: d.beneficiary_name,
          amountPaise: Number(d.amount_paise),
          status: d.status,
          createdAt: d.created_at instanceof Date ? d.created_at.toISOString() : String(d.created_at),
        })),
      };
    });
    return NextResponse.json(data);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load cards and services");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Card service unavailable");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = cardServiceSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Invalid card or service request.", validationErrors(parsed.error.issues));
  }
  const payload = parsed.data;
  const actor = auditActor(auth.session);

  try {
    const result = await withTenant(tenantId, async (client) => {
      const cust = await client.query<{ customer_id: string }>(
        `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      const customerId = cust.rows[0]?.customer_id;
      if (!customerId) return null;

      if (payload.action === "UPDATE_CARD_CONTROLS") {
        const res = await client.query(
          `UPDATE public.cards
              SET online_enabled = $4, international_enabled = $5, daily_limit_paise = $6
            WHERE tenant_id = $1 AND id = $2 AND customer_id = $3
            RETURNING id`,
          [tenantId, payload.cardId, customerId, payload.onlineEnabled, payload.internationalEnabled, payload.dailyLimitPaise],
        );
        if ((res.rowCount ?? 0) === 0) return { notFound: true as const };
        await writeAuditEvent(client, tenantId, actor, "CARD.CONTROLS_UPDATED", "CARD", payload.cardId, {});
        return { ok: true as const };
      }

      if (payload.action === "BLOCK_CARD") {
        const res = await client.query(
          `UPDATE public.cards SET status = 'BLOCKED' WHERE tenant_id = $1 AND id = $2 AND customer_id = $3 RETURNING id`,
          [tenantId, payload.cardId, customerId],
        );
        if ((res.rowCount ?? 0) === 0) return { notFound: true as const };
        await writeAuditEvent(client, tenantId, actor, "CARD.BLOCKED", "CARD", payload.cardId, {});
        return { ok: true as const };
      }

      if (payload.action === "REQUEST_GREEN_PIN") {
        const res = await client.query(
          `UPDATE public.cards SET green_pin_requested_at = now() WHERE tenant_id = $1 AND id = $2 AND customer_id = $3 RETURNING id`,
          [tenantId, payload.cardId, customerId],
        );
        if ((res.rowCount ?? 0) === 0) return { notFound: true as const };
        await writeAuditEvent(client, tenantId, actor, "CARD.GREEN_PIN_REQUESTED", "CARD", payload.cardId, {});
        return { ok: true as const };
      }

      const acct = await client.query<{ id: string; home_branch_id: string }>(
        `SELECT id, home_branch_id FROM public.bank_accounts WHERE tenant_id = $1 AND id = $2 AND customer_id = $3 LIMIT 1`,
        [tenantId, payload.accountId, customerId],
      );
      if (!acct.rows[0]) return { notFound: true as const };

      const startSerial = Math.floor(100000 + Math.random() * 800000);
      const endSerial = startSerial + payload.leaves - 1;
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO public.cheque_books
           (tenant_id, customer_id, account_id, branch_id, start_serial, end_serial, status)
         VALUES ($1,$2,$3,$4,$5,$6,'REQUESTED')
         RETURNING id`,
        [tenantId, customerId, payload.accountId, acct.rows[0].home_branch_id, startSerial, endSerial],
      );
      await writeAuditEvent(client, tenantId, actor, "SERVICE.CHEQUE_BOOK_REQUESTED", "CHEQUE_BOOK", inserted.rows[0].id, {
        leaves: payload.leaves,
      });
      return { ok: true as const };
    });

    if (!result || "notFound" in result) {
      return notFound("Requested card or account was not found in your profile.");
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to process card or service request");
  }
}
