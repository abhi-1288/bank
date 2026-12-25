import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { assertBranchAccess, BranchScopeError, requireBranchScope } from "@/lib/banking/branch-scope";
import { withTenant } from "@/lib/db/pool";
import { badRequest, notFound, problem, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { newId } from "@/lib/utils";
import { serviceRequestCreateSchema, serviceRequestUpdateSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.customer.read");
  if (auth.error) return auth.error;

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Service requests unavailable");

  const statusFilter = request.nextUrl.searchParams.get("status") || null;
  const customerIdFilter = request.nextUrl.searchParams.get("customerId") || null;

  try {
    const items = await withTenant(tenantId, async (client) => {
      const scopeBranchId = await requireBranchScope(client, auth.session);
      const res = await client.query(
        `SELECT sr.request_id, sr.request_ref, sr.customer_id, sr.account_id, sr.branch_id,
                sr.category, sr.subject, sr.description, sr.priority, sr.status,
                sr.created_by_name, sr.assigned_to_name, sr.resolution_note,
                sr.created_at, sr.resolved_at,
                c.customer_no, c.full_name AS customer_name,
                a.account_number
           FROM banking.service_requests sr
           LEFT JOIN banking.customers c ON c.tenant_id = sr.tenant_id AND c.customer_id = sr.customer_id
           LEFT JOIN public.bank_accounts a ON a.tenant_id = sr.tenant_id AND a.id = sr.account_id
          WHERE sr.tenant_id = $1
            AND ($2::uuid IS NULL OR sr.branch_id = $2)
            AND ($3::text IS NULL OR sr.status = $3)
            AND ($4::uuid IS NULL OR sr.customer_id = $4)
          ORDER BY sr.created_at DESC
          LIMIT 100`,
        [tenantId, scopeBranchId, statusFilter, customerIdFilter],
      );
      return res.rows.map((r) => ({
        id: r.request_id,
        requestRef: r.request_ref,
        customerId: r.customer_id,
        customerNo: r.customer_no,
        customerName: r.customer_name,
        accountId: r.account_id,
        accountNumber: r.account_number,
        category: r.category,
        subject: r.subject,
        description: r.description,
        priority: r.priority,
        status: r.status,
        createdByName: r.created_by_name,
        assignedToName: r.assigned_to_name,
        resolutionNote: r.resolution_note,
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        resolvedAt: r.resolved_at instanceof Date ? r.resolved_at.toISOString() : r.resolved_at,
      }));
    });
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Access denied", error.message);
    }
    return serviceErrorResponse(error, "Unable to load service requests");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, ["tenant.customer.create", "tenant.customer.update", "portal.branch.access"]);
  if (auth.error) return auth.error;

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to create service request");

  const body = await request.json().catch(() => null);
  const parsed = serviceRequestCreateSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Service request details are invalid.", validationErrors(parsed.error.issues));
  }

  const d = parsed.data;
  const actor = auditActor(auth.session);
  const requestRef = `SR-${newId().slice(0, 8).toUpperCase()}`;

  try {
    const created = await withTenant(tenantId, async (client) => {
      const custRes = await client.query<{ customer_id: string; customer_no: string; primary_branch_id: string | null }>(
        `SELECT customer_id, customer_no, primary_branch_id
           FROM banking.customers
          WHERE tenant_id = $1 AND customer_id = $2
          LIMIT 1`,
        [tenantId, d.customerId],
      );
      const customer = custRes.rows[0];
      if (!customer) return null;
      await assertBranchAccess(client, auth.session, customer.primary_branch_id);

      let accountId: string | null = null;
      if (d.accountId) {
        const acctRes = await client.query<{ id: string }>(
          `SELECT id FROM public.bank_accounts WHERE tenant_id = $1 AND id = $2 AND customer_id = $3 LIMIT 1`,
          [tenantId, d.accountId, customer.customer_id],
        );
        if (!acctRes.rows[0]) {
          throw new BranchScopeError(400, "INVALID_ACCOUNT", "Selected account does not belong to this customer.");
        }
        accountId = acctRes.rows[0].id;
      }

      const ins = await client.query(
        `INSERT INTO banking.service_requests
           (tenant_id, customer_id, account_id, branch_id, request_ref, category, subject,
            description, priority, status, created_by_user_id, created_by_name)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'OPEN',$10,$11)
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
        "CUSTOMER",
        customer.customer_no,
        { customerId: customer.customer_id, requestId: row.request_id, requestRef, category: d.category },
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

    if (!created) return notFound("Customer not found.");
    return NextResponse.json({ serviceRequest: created }, { status: 201 });
  } catch (error) {
    if (error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Service request failed", error.message);
    }
    return serviceErrorResponse(error, "Unable to create service request");
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await authorizeApi(request, ["tenant.customer.update", "tenant.customer.verify", "tenant.workflow.manage"]);
  if (auth.error) return auth.error;

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to update service request");

  const body = await request.json().catch(() => null);
  const parsed = serviceRequestUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Service request update is invalid.", validationErrors(parsed.error.issues));
  }

  const d = parsed.data;
  const actor = auditActor(auth.session);

  try {
    const updated = await withTenant(tenantId, async (client) => {
      const existing = await client.query<{ request_id: string; request_ref: string; branch_id: string | null }>(
        `SELECT request_id, request_ref, branch_id FROM banking.service_requests WHERE tenant_id = $1 AND request_id = $2 LIMIT 1`,
        [tenantId, d.requestId],
      );
      if (!existing.rows[0]) return null;
      await assertBranchAccess(client, auth.session, existing.rows[0].branch_id);

      const isResolved = d.status === "RESOLVED" || d.status === "CLOSED" || d.status === "REJECTED";
      const res = await client.query(
        `UPDATE banking.service_requests
            SET status = $3,
                resolution_note = COALESCE($4, resolution_note),
                assigned_to_name = $5,
                resolved_at = CASE WHEN $6::boolean THEN now() ELSE resolved_at END,
                updated_at = now()
          WHERE tenant_id = $1 AND request_id = $2
          RETURNING request_id, request_ref, status, resolution_note, resolved_at`,
        [tenantId, d.requestId, d.status, d.resolutionNote ?? null, actor.actorName, isResolved],
      );
      await writeAuditEvent(
        client,
        tenantId,
        actor,
        "SERVICE_REQUEST.UPDATED",
        "SERVICE_REQUEST",
        existing.rows[0].request_ref,
        { status: d.status, resolutionNote: d.resolutionNote ?? null },
      );
      return res.rows[0];
    });
    if (!updated) return notFound("Service request not found.");
    return NextResponse.json({ ok: true, serviceRequest: updated });
  } catch (error) {
    if (error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Access denied", error.message);
    }
    return serviceErrorResponse(error, "Unable to update service request");
  }
}
