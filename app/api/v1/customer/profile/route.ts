import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { badRequest, notFound, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";

const updateProfileSchema = z.object({
  mobile: z.string().trim().min(10).max(15).optional(),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
});

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Profile unavailable");

  try {
    const data = await withTenant(tenantId, async (client) => {
      const custRes = await client.query<{
        customer_id: string;
        customer_no: string;
        full_name: string;
        customer_type: string;
        status: string;
        email: string | null;
        mobile: string | null;
        branch_name: string | null;
        branch_ifsc: string | null;
        created_at: Date;
      }>(
        `SELECT c.customer_id, c.customer_no, c.full_name, c.customer_type, c.status,
                c.email, c.mobile, b.name AS branch_name, b.ifsc AS branch_ifsc, c.created_at
           FROM banking.customers c
           LEFT JOIN banking.branches b ON b.tenant_id = c.tenant_id AND b.branch_id = c.primary_branch_id
          WHERE c.tenant_id = $1 AND c.user_id = $2
          LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      const c = custRes.rows[0] ?? null;

      const disputes = c
        ? await client.query<{
            id: string;
            case_ref: string;
            category: string;
            subject: string;
            status: string;
            created_at: Date;
          }>(
            `SELECT id, case_ref, category, subject, status, created_at
               FROM public.disputes WHERE tenant_id = $1 AND customer_id = $2 ORDER BY created_at DESC LIMIT 10`,
            [tenantId, c.customer_id],
          )
        : { rows: [] };

      const sessions = await client.query<{
        session_id: string;
        created_at: Date;
        last_seen_at: Date;
        expires_at: Date;
      }>(
        `SELECT session_id, created_at, last_seen_at, expires_at
           FROM banking.sessions
          WHERE tenant_id = $1 AND user_id = $2 AND revoked_at IS NULL
          ORDER BY last_seen_at DESC LIMIT 5`,
        [tenantId, auth.session.userId],
      ).catch(() => ({ rows: [] }));

      return {
        profile: c
          ? {
              id: c.customer_id,
              customerNo: c.customer_no,
              fullName: c.full_name,
              customerType: c.customer_type,
              status: c.status,
              email: c.email,
              mobile: c.mobile,
              branchName: c.branch_name,
              branchIfsc: c.branch_ifsc,
              createdAt: c.created_at instanceof Date ? c.created_at.toISOString() : String(c.created_at),
            }
          : null,
        disputes: disputes.rows.map((d) => ({
          id: d.id,
          caseRef: d.case_ref,
          category: d.category,
          subject: d.subject,
          status: d.status,
          createdAt: d.created_at instanceof Date ? d.created_at.toISOString() : String(d.created_at),
        })),
        activeSessions: sessions.rows.map((s) => ({
          id: s.session_id,
          createdAt: s.created_at instanceof Date ? s.created_at.toISOString() : String(s.created_at),
          lastSeenAt: s.last_seen_at instanceof Date ? s.last_seen_at.toISOString() : String(s.last_seen_at),
          expiresAt: s.expires_at instanceof Date ? s.expires_at.toISOString() : String(s.expires_at),
        })),
      };
    });
    return NextResponse.json(data);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load customer profile");
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Profile update unavailable");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Profile update payload is invalid.", validationErrors(parsed.error.issues));
  }

  const actor = auditActor(auth.session);
  try {
    const updated = await withTenant(tenantId, async (client) => {
      const cust = await client.query<{ customer_id: string }>(
        `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      const customerId = cust.rows[0]?.customer_id;
      if (!customerId) return null;

      await client.query(
        `UPDATE banking.customers
            SET mobile = COALESCE($3, mobile),
                email = COALESCE($4, email)
          WHERE tenant_id = $1 AND customer_id = $2`,
        [tenantId, customerId, parsed.data.mobile ?? null, parsed.data.email ?? null],
      );
      await writeAuditEvent(client, tenantId, actor, "CUSTOMER.PROFILE_UPDATED", "CUSTOMER", customerId, {
        fields: Object.keys(parsed.data),
      });
      return { id: customerId };
    });
    if (!updated) return notFound("Customer profile not found.");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to update profile");
  }
}
