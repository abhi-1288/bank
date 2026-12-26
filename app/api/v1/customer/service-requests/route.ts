import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { BranchScopeError } from "@/lib/banking/branch-scope";
import { withTenant } from "@/lib/db/pool";
import { badRequest, notFound, problem, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { newId } from "@/lib/utils";
import { serviceRequestCustomerCreateSchema } from "@/lib/validation";

async function resolveCustomer(client: import("pg").PoolClient, tenantId: string, userId: string | null) {
  if (!userId) return null;
  const res = await client.query<{
    customer_id: string;
    customer_no: string;
    full_name: string;
    primary_branch_id: string | null;
  }>(
    `SELECT customer_id, customer_no, full_name, primary_branch_id
       FROM banking.customers
      WHERE tenant_id = $1 AND user_id = $2
      LIMIT 1`,
    [tenantId, userId],
  );
  return res.rows[0] ?? null;
}

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Service requests unavailable");

  try {
    const payload = await withTenant(tenantId, async (client) => {
      const customer = await resolveCustomer(client, tenantId, auth.session.userId ?? null);
      if (!customer) return null;

      const [requests, accounts] = await Promise.all([
        client.query(
          `SELECT sr.request_id, sr.request_ref, sr.account_id, sr.category, sr.subject, sr.description,
                  sr.priority, sr.status, sr.requested_by, sr.created_by_name, sr.assigned_to_name,
                  sr.forward_note, sr.forwarded_by_name, sr.forwarded_at,
                  sr.verification_note, sr.verified_by_name, sr.verified_at,
                  sr.approval_note, sr.approved_by_name, sr.approved_at,
                  sr.resolution_note, sr.created_at, sr.resolved_at,
                  a.account_number
             FROM banking.service_requests sr
             LEFT JOIN public.bank_accounts a ON a.tenant_id = sr.tenant_id AND a.id = sr.account_id
            WHERE sr.tenant_id = $1 AND sr.customer_id = $2
            ORDER BY sr.created_at DESC
            LIMIT 100`,
          [tenantId, customer.customer_id],
        ),
        client.query<{ id: string; account_number: string }>(
          `SELECT id, account_number FROM public.bank_accounts WHERE tenant_id = $1 AND customer_id = $2 ORDER BY opened_at DESC`,
          [tenantId, customer.customer_id],
        ),
      ]);

      return {
        items: requests.rows.map((r) => ({
          id: r.request_id,
          requestRef: r.request_ref,
          accountNumber: r.account_number,
          category: r.category,
          subject: r.subject,
          description: r.description,
          priority: r.priority,
          status: r.status,
          requestedBy: r.requested_by,
          createdByName: r.created_by_name,
          assignedToName: r.assigned_to_name,
          forwardNote: r.forward_note,
          forwardedByName: r.forwarded_by_name,
          forwardedAt: r.forwarded_at instanceof Date ? r.forwarded_at.toISOString() : r.forwarded_at,
          verificationNote: r.verification_note,
          verifiedByName: r.verified_by_name,
          verifiedAt: r.verified_at instanceof Date ? r.verified_at.toISOString() : r.verified_at,
          approvalNote: r.approval_note,
          approvedByName: r.approved_by_name,
          approvedAt: r.approved_at instanceof Date ? r.approved_at.toISOString() : r.approved_at,
          resolutionNote: r.resolution_note,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
          resolvedAt: r.resolved_at instanceof Date ? r.resolved_at.toISOString() : r.resolved_at,
        })),
        accounts: accounts.rows,
      };
    });

    if (!payload) return notFound("Customer record not found.");
    return NextResponse.json(payload);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load service requests");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to create service request");

  const body = await request.json().catch(() => null);
  const parsed = serviceRequestCustomerCreateSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Service request details are invalid.", validationErrors(parsed.error.issues));
  }

  const d = parsed.data;
  const actor = auditActor(auth.session);
  const requestRef = `SR-${newId().slice(0, 8).toUpperCase()}`;

  try {
    const created = await withTenant(tenantId, async (client) => {
      const customer = await resolveCustomer(client, tenantId, auth.session.userId ?? null);
      if (!customer) return null;

      let accountId: string | null = null;
      if (d.accountId) {
        const acctRes = await client.query<{ id: string }>(
          `SELECT id FROM public.bank_accounts WHERE tenant_id = $1 AND id = $2 AND customer_id = $3 LIMIT 1`,
          [tenantId, d.accountId, customer.customer_id],
        );
        if (!acctRes.rows[0]) {
          throw new BranchScopeError(400, "INVALID_ACCOUNT", "Selected account does not belong to you.");
        }
        accountId = acctRes.rows[0].id;
      }

      const ins = await client.query(
        `INSERT INTO banking.service_requests
           (tenant_id, customer_id, account_id, branch_id, request_ref, category, subject,
            description, priority, status, requested_by, created_by_user_id, created_by_name)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'OPEN','CUSTOMER',$10,$11)
         RETURNING request_id, request_ref, category, subject, priority, status, created_at`,
        [
          tenantId,
          customer.customer_id,
          accountId,
          customer.primary_branch_id,
          requestRef,
          d.category,
          d.subject,
          d.description,
          d.priority,
          auth.session.userId ?? null,
          actor.actorName,
        ],
      );
      const row = ins.rows[0];

      await writeAuditEvent(
        client,
        tenantId,
        actor,
        "SERVICE_REQUEST.CREATED",
        "SERVICE_REQUEST",
        row.request_id,
        {
          customerId: customer.customer_id,
          requestRef,
          category: d.category,
          requestedBy: "CUSTOMER",
        },
        "CUSTOMER",
      );

      return {
        id: row.request_id,
        requestRef: row.request_ref,
        category: row.category,
        subject: row.subject,
        priority: row.priority,
        status: row.status,
        createdAt: row.created_at.toISOString(),
      };
    });

    if (!created) return notFound("Customer record not found.");
    return NextResponse.json({ serviceRequest: created }, { status: 201 });
  } catch (error) {
    if (error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Service request failed", error.message);
    }
    return serviceErrorResponse(error, "Unable to create service request");
  }
}
