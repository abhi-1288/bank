import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { assertBranchAccess, BranchScopeError } from "@/lib/banking/branch-scope";
import { withTenant } from "@/lib/db/pool";
import { badRequest, notFound, problem } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { uuidSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string; docId: string }> };

/** Streams a private KYC document/photo/signature stored in PostgreSQL with strict auth + branch scope. */
export async function GET(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.customer.read");
  if (auth.error) return auth.error;

  const { id, docId } = await context.params;
  const parsedCustomerId = uuidSchema.safeParse(id);
  const parsedDocId = uuidSchema.safeParse(docId);
  if (!parsedCustomerId.success || !parsedDocId.success) {
    return badRequest("Invalid customer or document id.");
  }

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Document unavailable");

  try {
    const file = await withTenant(tenantId, async (client) => {
      const custRes = await client.query<{ primary_branch_id: string | null }>(
        `SELECT primary_branch_id FROM banking.customers WHERE tenant_id = $1 AND customer_id = $2 LIMIT 1`,
        [tenantId, parsedCustomerId.data],
      );
      if (!custRes.rows[0]) return null;
      await assertBranchAccess(client, auth.session, custRes.rows[0].primary_branch_id);

      const docRes = await client.query<{
        mime_type: string;
        original_filename: string | null;
        content_bytes: Buffer | null;
      }>(
        `SELECT mime_type, original_filename, content_bytes
           FROM banking.customer_documents
          WHERE tenant_id = $1 AND customer_id = $2 AND document_id = $3
          LIMIT 1`,
        [tenantId, parsedCustomerId.data, parsedDocId.data],
      );
      return docRes.rows[0] ?? null;
    });

    if (!file || !file.content_bytes) return notFound("Document content not found.");
    const filename = (file.original_filename || "document").replace(/[^\w.\- ]+/g, "_");
    const isImage = file.mime_type.startsWith("image/");
    const disposition = isImage ? "inline" : "attachment";

    return new NextResponse(new Uint8Array(file.content_bytes), {
      status: 200,
      headers: {
        "Content-Type": file.mime_type,
        "Content-Disposition": `${disposition}; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (error) {
    if (error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Access denied", error.message);
    }
    return serviceErrorResponse(error, "Unable to retrieve customer document");
  }
}
