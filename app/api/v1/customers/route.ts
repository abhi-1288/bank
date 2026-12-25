import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { hashPassword } from "@/lib/auth/password";
import { withTenant } from "@/lib/db/pool";
import { badRequest, serviceErrorResponse, validationErrors } from "@/lib/http/service-error";
import { queryListSchema, customerCreateSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.customer.read");
  if (auth.error) return auth.error;
  const parsed = queryListSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return badRequest("Invalid query.", validationErrors(parsed.error.issues));

  const { session } = auth;
  if (!session.tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to load customers");
  try {
    const rows = await withTenant(session.tenantId, async (client) => {
      let branchId: string | null = null;
      let customerId: string | null = null;
      if (session.portal === "BRANCH") {
        const own = await client.query<{ branch_id: string }>(
          `SELECT branch_id FROM banking.employees WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
          [session.tenantId, session.userId],
        );
        branchId = own.rows[0]?.branch_id ?? "00000000-0000-0000-0000-000000000000";
      }
      if (session.portal === "CUSTOMER") {
        const own = await client.query<{ customer_id: string }>(
          `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
          [session.tenantId, session.userId],
        );
        customerId = own.rows[0]?.customer_id ?? "00000000-0000-0000-0000-000000000000";
      }
      const result = await client.query(
        `SELECT c.customer_id, c.customer_no, c.customer_type, c.status, c.full_name, c.is_synthetic,
                b.name AS branch
           FROM banking.customers c
           LEFT JOIN banking.branches b ON b.tenant_id = c.tenant_id AND b.branch_id = c.primary_branch_id
          WHERE c.tenant_id = $1
            AND ($2::text IS NULL OR c.full_name ILIKE $2 OR c.customer_no ILIKE $2)
            AND ($3::uuid IS NULL OR c.primary_branch_id = $3)
            AND ($4::uuid IS NULL OR c.customer_id = $4)
          ORDER BY c.created_at DESC LIMIT $5`,
        [session.tenantId, parsed.data.q ? `%${parsed.data.q}%` : null, branchId, customerId, parsed.data.limit],
      );
      return result.rows;
    });
    return NextResponse.json({ items: rows });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load customers");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.customer.create");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to create customer");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = customerCreateSchema.safeParse(body);
  if (!parsed.success) return badRequest("Customer details are invalid.", validationErrors(parsed.error.issues));
  const d = parsed.data;
  const normalizedEmail = d.email.trim().toLowerCase();

  try {
<<<<<<< HEAD
    const customerNo = d.customerNo ?? `CUST-${new Date().getTime()}`;
    // Check for duplicate customer number
    const duplicate = await withTenant(tenantId, async (client) => {
      const existing = await client.query<{ rowCount: number } | null>(
        `SELECT 1 FROM banking.customers WHERE tenant_id = $1 AND customer_no = $2 LIMIT 1`,
        [tenantId, customerNo],
      );
      return (existing?.rowCount ?? 0) > 0;
    });
    if (duplicate) {
      return badRequest("Customer number already exists.");
    }
    const { session } = auth;
    const user = await withTenant(tenantId, async (client) => {
      const existingUser = await client.query<{ rowCount: number } | null>(
=======
    const customerNo = d.customerNo ?? `CUST-${Date.now()}`;
    const hashed = await hashPassword(d.password);

    const outcome = await withTenant(tenantId, async (client) => {
      const existing = await client.query(
        `SELECT 1 FROM banking.customers WHERE tenant_id = $1 AND customer_no = $2 LIMIT 1`,
        [tenantId, customerNo],
      );
      if ((existing.rowCount ?? 0) > 0) {
        return { conflict: "Customer number already exists." as const };
      }

      const existingUser = await client.query(
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
        `SELECT 1 FROM banking.users WHERE tenant_id = $1 AND email = $2 LIMIT 1`,
        [tenantId, normalizedEmail],
      );
<<<<<<< HEAD
      if ((existingUser?.rowCount ?? 0) > 0) {
        return badRequest("A user already uses this email.");
      }
      const { hashPassword } = await import("@/lib/auth/password");
      const hashed = await hashPassword(d.password);
      const createdUser = await client.query(
=======
      if ((existingUser.rowCount ?? 0) > 0) {
        return { conflict: "A user already uses this email." as const };
      }

      let primaryBranchId = d.branchId ?? null;
      if (auth.session.portal === "BRANCH") {
        const ownBranch = await client.query<{ branch_id: string }>(
          `SELECT branch_id FROM banking.employees WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
          [tenantId, auth.session.userId],
        );
        primaryBranchId = ownBranch.rows[0]?.branch_id ?? null;
      }

      const createdUser = await client.query<{ user_id: string }>(
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
        `INSERT INTO banking.users (tenant_id, user_type, email, display_name, status, mobile)
         VALUES ($1,'CUSTOMER',$2,$3,'ACTIVE',$4) RETURNING user_id`,
        [tenantId, normalizedEmail, d.fullName, d.mobile?.trim() || null],
      );
      const userId = createdUser.rows[0].user_id;

      await client.query(
        `INSERT INTO banking.credentials (tenant_id, user_id, password_hash)
         VALUES ($1,$2,$3)`,
        [tenantId, userId, hashed],
      );

      const createdCustomer = await client.query<{
        customer_id: string;
        customer_no: string;
        full_name: string;
        status: string;
      }>(
        `INSERT INTO banking.customers
           (tenant_id, customer_no, user_id, primary_branch_id, customer_type, full_name, status, is_synthetic, email, mobile)
         VALUES ($1,$2,$3,$4,$5,$6,'KYC_PENDING',false,$7,$8)
         RETURNING customer_id, customer_no, full_name, status`,
        [
          tenantId,
          customerNo,
          userId,
          primaryBranchId,
          d.customerType,
          d.fullName,
          normalizedEmail,
          d.mobile?.trim() || null,
        ],
      );

      await client.query(
        `INSERT INTO banking.audit_events
<<<<<<< HEAD
         (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json)
        VALUES ($1,'EMPLOYEE',$2,'IDENTITY.CUSTOMER_CREATED','CUSTOMER',$3,$4::jsonb)`,
        [tenantId, session.userId ?? "00000000-0000-0000-0000-000000000000", createdCustomer.rows[0].customer_id, JSON.stringify({ customerType: d.customerType })],
=======
           (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json)
         VALUES ($1,'EMPLOYEE',$2,'IDENTITY.CUSTOMER_CREATED','CUSTOMER',$3,$4::jsonb)`,
        [
          tenantId,
          auth.session.userId ?? null,
          createdCustomer.rows[0].customer_id,
          JSON.stringify({ customerType: d.customerType, branchId: primaryBranchId }),
        ],
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
      );

      return { customer: createdCustomer.rows[0] };
    });

    if ("conflict" in outcome) {
      return badRequest(outcome.conflict ?? "Unable to create customer.");
    }
    return NextResponse.json({ ok: true, customer: outcome.customer }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to create customer");
  }
}