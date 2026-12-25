import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { assertBranchAccess, BranchScopeError } from "@/lib/banking/branch-scope";
import { badRequest, forbidden, notFound, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { assertNotSelfApproval } from "@/lib/rbac/permissions";

const opActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("VERIFY_KYC"),
    customerId: z.string().uuid(),
    status: z.enum(["ACTIVE", "KYC_PENDING"]),
  }),
  z.object({
    action: z.literal("RESOLVE_DISPUTE"),
    disputeId: z.string().uuid(),
    status: z.enum(["IN_PROGRESS", "RESOLVED", "CLOSED"]),
    resolutionNote: z.string().trim().min(3).max(400),
  }),
]);

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.branch.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Branch operations unavailable");

  try {
    const payload = await withTenant(tenantId, async (client) => {
      const emp = await client.query<{ branch_id: string | null }>(
        `SELECT branch_id FROM banking.employees WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      const branchId = emp.rows[0]?.branch_id ?? null;
      const scopeBranch = auth.session.portal === "BRANCH" ? branchId ?? "00000000-0000-0000-0000-000000000000" : null;

      const [kycQueue, disputes, approvals, loans, cheques] = await Promise.all([
        client.query<{
          customer_id: string;
          customer_no: string;
          full_name: string;
          status: string;
          created_at: Date;
        }>(
          `SELECT customer_id, customer_no, full_name, status, created_at
             FROM banking.customers
            WHERE tenant_id = $1
              AND status = 'KYC_PENDING'
              AND ($2::uuid IS NULL OR primary_branch_id = $2)
            ORDER BY created_at DESC LIMIT 25`,
          [tenantId, scopeBranch],
        ),
        client.query<{
          id: string;
          case_ref: string;
          category: string;
          subject: string;
          status: string;
          sla_due_date: Date;
          resolution_note: string | null;
        }>(
          `SELECT id, case_ref, category, subject, status, sla_due_date, resolution_note
             FROM public.disputes
            WHERE tenant_id = $1
              AND ($2::uuid IS NULL OR branch_id = $2 OR branch_id IS NULL)
            ORDER BY created_at DESC LIMIT 25`,
          [tenantId, scopeBranch],
        ),
        client.query<{
          id: string;
          title: string;
          action_type: string;
          maker_name: string;
          status: string;
          amount_paise: string | null;
          created_at: Date;
        }>(
          `SELECT id, title, action_type, maker_name, status, amount_paise, created_at
             FROM public.approval_requests
            WHERE tenant_id = $1
              AND ($2::uuid IS NULL OR branch_id = $2 OR branch_id IS NULL)
            ORDER BY created_at DESC LIMIT 25`,
          [tenantId, scopeBranch],
        ),
        client.query<{
          id: string;
          loan_no: string;
          product_name: string;
          principal_paise: string;
          emi_paise: string;
          status: string;
          customer_name: string | null;
        }>(
          `SELECT l.id, l.loan_no, l.product_name, l.principal_paise, l.emi_paise, l.status, c.full_name AS customer_name
             FROM public.loans l
             LEFT JOIN banking.customers c ON c.tenant_id = l.tenant_id AND c.customer_id = l.customer_id
            WHERE l.tenant_id = $1
              AND ($2::uuid IS NULL OR c.primary_branch_id = $2)
            ORDER BY l.created_at DESC LIMIT 25`,
          [tenantId, scopeBranch],
        ),
        client.query<{
          id: string;
          start_serial: number;
          end_serial: number;
          status: string;
          requested_at: Date;
        }>(
          `SELECT id, start_serial, end_serial, status, requested_at
             FROM public.cheque_books
            WHERE tenant_id = $1
              AND ($2::uuid IS NULL OR branch_id = $2)
            ORDER BY requested_at DESC LIMIT 20`,
          [tenantId, scopeBranch],
        ),
      ]);

      return {
        kycQueue: kycQueue.rows.map((r) => ({
          id: r.customer_id,
          customerNo: r.customer_no,
          fullName: r.full_name,
          status: r.status,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        })),
        disputes: disputes.rows.map((d) => ({
          id: d.id,
          caseRef: d.case_ref,
          category: d.category,
          subject: d.subject,
          status: d.status,
          slaDueDate: d.sla_due_date instanceof Date ? d.sla_due_date.toISOString() : String(d.sla_due_date),
          resolutionNote: d.resolution_note,
        })),
        approvals: approvals.rows.map((a) => ({
          id: a.id,
          title: a.title,
          actionType: a.action_type,
          makerName: a.maker_name,
          status: a.status,
          amountPaise: a.amount_paise === null ? null : Number(a.amount_paise),
          createdAt: a.created_at instanceof Date ? a.created_at.toISOString() : String(a.created_at),
        })),
        loans: loans.rows.map((l) => ({
          id: l.id,
          loanNo: l.loan_no,
          productName: l.product_name,
          principalPaise: Number(l.principal_paise),
          emiPaise: Number(l.emi_paise),
          status: l.status,
          customerName: l.customer_name ?? "Customer",
        })),
        chequeBooks: cheques.rows.map((c) => ({
          id: c.id,
          startSerial: c.start_serial,
          endSerial: c.end_serial,
          status: c.status,
          requestedAt: c.requested_at instanceof Date ? c.requested_at.toISOString() : String(c.requested_at),
        })),
      };
    });
    return NextResponse.json(payload);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load branch operations");
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = opActionSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Invalid branch operation payload.", validationErrors(parsed.error.issues));
  }
  const payload = parsed.data;

  if (payload.action === "VERIFY_KYC") {
    const auth = await authorizeApi(request, "tenant.customer.verify");
    if (auth.error) return auth.error;
    const tenantId = auth.session.tenantId!;
    const actor = auditActor(auth.session);
    try {
      const updated = await withTenant(tenantId, async (client) => {
        const existing = await client.query<{
          customer_id: string;
          primary_branch_id: string | null;
        }>(
          `SELECT customer_id, primary_branch_id FROM banking.customers WHERE tenant_id = $1 AND customer_id = $2 LIMIT 1`,
          [tenantId, payload.customerId],
        );
        if (!existing.rows[0]) return { kind: "not_found" as const };
        try {
          await assertBranchAccess(client, auth.session, existing.rows[0].primary_branch_id);
        } catch (err) {
          if (err instanceof BranchScopeError) return { kind: "forbidden" as const, message: err.message };
          throw err;
        }

        const pendingAppr = await client.query<{ id: string; maker_user_id: string }>(
          `SELECT id, maker_user_id FROM public.approval_requests
            WHERE tenant_id = $1 AND action_type = 'KYC_VERIFY' AND entity_id = $2 AND status = 'PENDING'
            LIMIT 1`,
          [tenantId, payload.customerId],
        );
        if (pendingAppr.rows[0]) {
          try {
            assertNotSelfApproval(auth.session.userId ?? "", pendingAppr.rows[0].maker_user_id, "KYC_VERIFY");
          } catch {
            return {
              kind: "forbidden" as const,
              message: "Maker-checker policy violation: you cannot approve your own KYC verification request.",
            };
          }
        }

        const kycStatus = payload.status === "ACTIVE" ? "VERIFIED" : "PENDING";
        const isVerified = kycStatus === "VERIFIED";
        const res = await client.query<{ customer_id: string; status: string }>(
          `UPDATE banking.customers
              SET status = $3, kyc_status = $4,
                  kyc_verified_at = CASE WHEN $6::boolean THEN now() ELSE kyc_verified_at END,
                  approved_by = CASE WHEN $6::boolean THEN $5 ELSE approved_by END,
                  updated_at = now()
            WHERE tenant_id = $1 AND customer_id = $2
            RETURNING customer_id, status`,
          [tenantId, payload.customerId, payload.status, kycStatus, actor.actorName, isVerified],
        );
        if (pendingAppr.rows[0] && payload.status === "ACTIVE") {
          await client.query(
            `UPDATE public.approval_requests
                SET status = 'APPROVED', checker_user_id = $3, checker_name = $4, decided_at = now(), updated_at = now()
              WHERE tenant_id = $1 AND id = $2`,
            [tenantId, pendingAppr.rows[0].id, auth.session.userId ?? null, actor.actorName],
          );
          await client.query(
            `UPDATE banking.customer_documents
                SET verification_status = 'VERIFIED', verified_by = $3, verified_at = now()
              WHERE tenant_id = $1 AND customer_id = $2 AND verification_status = 'PENDING'`,
            [tenantId, payload.customerId, actor.actorName],
          );
        }
        await writeAuditEvent(client, tenantId, actor, "CUSTOMER.KYC_UPDATED", "CUSTOMER", payload.customerId, {
          status: payload.status,
          kycStatus,
        });
        return { kind: "ok" as const, customer: res.rows[0] };
      });
      if (updated.kind === "not_found") return notFound("Customer not found.");
      if (updated.kind === "forbidden") return forbidden(updated.message);
      return NextResponse.json({ ok: true, customer: updated.customer });
    } catch (error) {
      return serviceErrorResponse(error, "Unable to update KYC status");
    }
  }

  const auth = await authorizeApi(request, "portal.branch.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId!;
  const actor = auditActor(auth.session);
  try {
    const updated = await withTenant(tenantId, async (client) => {
      const existing = await client.query<{ id: string; branch_id: string | null }>(
        `SELECT id, branch_id FROM public.disputes WHERE tenant_id = $1 AND id = $2 LIMIT 1`,
        [tenantId, payload.disputeId],
      );
      if (!existing.rows[0]) return { kind: "not_found" as const };
      try {
        await assertBranchAccess(client, auth.session, existing.rows[0].branch_id);
      } catch (err) {
        if (err instanceof BranchScopeError) return { kind: "forbidden" as const, message: err.message };
        throw err;
      }

      const res = await client.query<{ id: string; status: string }>(
        `UPDATE public.disputes
            SET status = $3, resolution_note = $4
          WHERE tenant_id = $1 AND id = $2
          RETURNING id, status`,
        [tenantId, payload.disputeId, payload.status, payload.resolutionNote],
      );
      await writeAuditEvent(client, tenantId, actor, "DISPUTE.UPDATED", "DISPUTE", payload.disputeId, {
        status: payload.status,
      });
      return { kind: "ok" as const, dispute: res.rows[0] };
    });
    if (updated.kind === "not_found") return notFound("Dispute not found.");
    if (updated.kind === "forbidden") return forbidden(updated.message);
    return NextResponse.json({ ok: true, dispute: updated.dispute });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to update dispute");
  }
}
