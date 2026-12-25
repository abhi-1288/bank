import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { assertBranchAccess, BranchScopeError } from "@/lib/banking/branch-scope";
import { loadCustomer360, WorkflowError } from "@/lib/banking/customer-accounts";
import { withTenant } from "@/lib/db/pool";
import { badRequest, notFound, problem, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { updateCustomerIdentity } from "@/lib/identity/manage";
import { uuidSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

const customerUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(200).optional(),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
  mobile: z.string().trim().min(10).max(15).optional().or(z.literal("")),
  residentialAddress: z.string().trim().max(400).optional(),
  permanentAddress: z.string().trim().max(400).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  pinCode: z.string().trim().max(12).optional(),
  occupation: z.string().trim().max(120).optional(),
  nomineeName: z.string().trim().max(160).optional(),
  nomineeRelation: z.string().trim().max(64).optional(),
  nomineeAddress: z.string().trim().max(400).optional(),
  loginEnabled: z.boolean().optional(),
});

export async function GET(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.customer.read");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid customer id.");

  try {
    const data = await loadCustomer360(auth.session, parsedId.data);
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof WorkflowError || error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Unable to load customer profile", error.message);
    }
    return serviceErrorResponse(error, "Unable to load customer profile");
  }
}

export async function PUT(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.customer.update");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid customer id.");

  const body = await request.json().catch(() => null);
  const parsed = customerUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Customer update payload is invalid.", validationErrors(parsed.error.issues));
  }

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to update customer");

  try {
    // Enforce branch scope before allowing any customer update
    await withTenant(tenantId, async (client) => {
      const custRes = await client.query<{ primary_branch_id: string | null }>(
        `SELECT primary_branch_id FROM banking.customers WHERE tenant_id = $1 AND customer_id = $2 LIMIT 1`,
        [tenantId, parsedId.data],
      );
      if (!custRes.rows[0]) throw new WorkflowError(404, "CUSTOMER_NOT_FOUND", "Customer not found.");
      await assertBranchAccess(client, auth.session, custRes.rows[0].primary_branch_id);
    });

    const d = parsed.data;
    if (d.fullName || d.email || d.loginEnabled !== undefined) {
      await updateCustomerIdentity(auth.session, parsedId.data, {
        fullName: d.fullName,
        email: d.email,
        loginEnabled: d.loginEnabled,
      });
    }

    const updated = await withTenant(tenantId, async (client) => {
      const res = await client.query(
        `UPDATE banking.customers
            SET mobile = COALESCE($3, mobile),
                residential_address = COALESCE($4, residential_address),
                permanent_address = COALESCE($5, permanent_address),
                city = COALESCE($6, city),
                state = COALESCE($7, state),
                pin_code = COALESCE($8, pin_code),
                occupation = COALESCE($9, occupation),
                nominee_name = COALESCE($10, nominee_name),
                nominee_relation = COALESCE($11, nominee_relation),
                nominee_address = COALESCE($12, nominee_address),
                updated_at = now()
          WHERE tenant_id = $1 AND customer_id = $2
          RETURNING customer_id, customer_no, full_name, status, kyc_status`,
        [
          tenantId,
          parsedId.data,
          d.mobile || null,
          d.residentialAddress ?? null,
          d.permanentAddress ?? null,
          d.city ?? null,
          d.state ?? null,
          d.pinCode ?? null,
          d.occupation ?? null,
          d.nomineeName ?? null,
          d.nomineeRelation ?? null,
          d.nomineeAddress ?? null,
        ],
      );
      if (!res.rows[0]) return null;
      await writeAuditEvent(
        client,
        tenantId,
        auditActor(auth.session),
        "CUSTOMER.PROFILE_UPDATED",
        "CUSTOMER",
        res.rows[0].customer_no,
        { customerId: parsedId.data, fields: Object.keys(d) },
      );
      return res.rows[0];
    });

    if (!updated) return notFound("Customer not found.");
    return NextResponse.json({ ok: true, customer: updated });
  } catch (error) {
    if (error instanceof WorkflowError || error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Unable to update customer", error.message);
    }
    return serviceErrorResponse(error, "Unable to update customer");
  }
}

export async function PATCH(request: NextRequest, context: Context) {
  return PUT(request, context);
}