import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { assertBranchAccess, BranchScopeError } from "@/lib/banking/branch-scope";
import {
  maskDocumentRef,
  safeExtensionForMime,
  validateDocumentUpload,
} from "@/lib/banking/documents";
import { withTenant } from "@/lib/db/pool";
import { badRequest, notFound, problem } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { newId } from "@/lib/utils";
import { uuidSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.customer.read");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid customer id.");

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to list documents");

  try {
    const docs = await withTenant(tenantId, async (client) => {
      const custRes = await client.query<{ primary_branch_id: string | null }>(
        `SELECT primary_branch_id FROM banking.customers WHERE tenant_id = $1 AND customer_id = $2 LIMIT 1`,
        [tenantId, parsedId.data],
      );
      if (!custRes.rows[0]) return null;
      await assertBranchAccess(client, auth.session, custRes.rows[0].primary_branch_id);

      const res = await client.query(
        `SELECT document_id, document_type, document_ref_mask, original_filename,
                mime_type, size_bytes, verification_status, verified_by, rejection_reason, uploaded_at
           FROM banking.customer_documents
          WHERE tenant_id = $1 AND customer_id = $2
          ORDER BY uploaded_at DESC`,
        [tenantId, parsedId.data],
      );
      return res.rows.map((d) => ({
        id: d.document_id,
        documentType: d.document_type,
        documentRefMask: d.document_ref_mask ?? null,
        originalFilename: d.original_filename ?? null,
        mimeType: d.mime_type,
        sizeBytes: Number(d.size_bytes ?? 0),
        verificationStatus: d.verification_status,
        verifiedBy: d.verified_by ?? null,
        rejectionReason: d.rejection_reason ?? null,
        uploadedAt: d.uploaded_at instanceof Date ? d.uploaded_at.toISOString() : String(d.uploaded_at),
      }));
    });
    if (!docs) return notFound("Customer not found.");
    return NextResponse.json({ items: docs });
  } catch (error) {
    if (error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Access denied", error.message);
    }
    return serviceErrorResponse(error, "Unable to list customer documents");
  }
}

export async function POST(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, ["tenant.customer.create", "tenant.customer.update"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid customer id.");

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to upload document");

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return badRequest("Expected multipart/form-data upload.");
  }

  const fileEntry = formData.get("file");
  const documentTypeRaw = String(formData.get("documentType") ?? "").trim().toUpperCase();
  const documentRefRaw = String(formData.get("documentRef") ?? "").trim();

  if (!(fileEntry instanceof File)) {
    return badRequest("Please attach a document file.");
  }

  const bytes = new Uint8Array(await fileEntry.arrayBuffer());
  const validation = validateDocumentUpload({
    mimeType: fileEntry.type,
    sizeBytes: bytes.byteLength,
    bytes,
    documentType: documentTypeRaw,
  });
  if (!validation.ok) {
    return badRequest(validation.message);
  }

  const safeFilename = (fileEntry.name || `${validation.documentType.toLowerCase()}.${safeExtensionForMime(fileEntry.type)}`)
    .replace(/[^\w.\- ]+/g, "_")
    .slice(0, 120);
  const storageKey = `pg://kyc/${tenantId}/${parsedId.data}/${newId()}.${safeExtensionForMime(fileEntry.type)}`;
  const refMask = maskDocumentRef(documentRefRaw);
  const actor = auditActor(auth.session);

  try {
    const saved = await withTenant(tenantId, async (client) => {
      const custRes = await client.query<{ customer_no: string; primary_branch_id: string | null }>(
        `SELECT customer_no, primary_branch_id FROM banking.customers WHERE tenant_id = $1 AND customer_id = $2 LIMIT 1`,
        [tenantId, parsedId.data],
      );
      const customer = custRes.rows[0];
      if (!customer) return null;
      await assertBranchAccess(client, auth.session, customer.primary_branch_id);

      const ins = await client.query<{
        document_id: string;
        document_type: string;
        mime_type: string;
        size_bytes: string;
        verification_status: string;
        uploaded_at: Date;
      }>(
        `INSERT INTO banking.customer_documents
           (tenant_id, customer_id, document_type, document_ref_mask, storage_key,
            original_filename, mime_type, size_bytes, content_bytes, uploaded_by, verification_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'PENDING')
         RETURNING document_id, document_type, mime_type, size_bytes, verification_status, uploaded_at`,
        [
          tenantId,
          parsedId.data,
          validation.documentType,
          refMask,
          storageKey,
          safeFilename,
          fileEntry.type,
          bytes.byteLength,
          Buffer.from(bytes),
          actor.actorName,
        ],
      );
      const doc = ins.rows[0];

      // Update customer photo / signature reference key when applicable
      if (validation.documentType === "CUSTOMER_PHOTO") {
        await client.query(
          `UPDATE banking.customers SET photo_object_key = $3, updated_at = now() WHERE tenant_id = $1 AND customer_id = $2`,
          [tenantId, parsedId.data, doc.document_id],
        );
      } else if (validation.documentType === "SIGNATURE_PHOTO") {
        await client.query(
          `UPDATE banking.customers SET signature_object_key = $3, updated_at = now() WHERE tenant_id = $1 AND customer_id = $2`,
          [tenantId, parsedId.data, doc.document_id],
        );
      }

      await writeAuditEvent(
        client,
        tenantId,
        actor,
        "CUSTOMER.DOCUMENT_UPLOADED",
        "CUSTOMER",
        customer.customer_no,
        {
          customerId: parsedId.data,
          documentId: doc.document_id,
          documentType: validation.documentType,
          mimeType: fileEntry.type,
          sizeBytes: bytes.byteLength,
        },
      );

      return {
        id: doc.document_id,
        documentType: doc.document_type,
        documentRefMask: refMask,
        originalFilename: safeFilename,
        mimeType: doc.mime_type,
        sizeBytes: Number(doc.size_bytes),
        verificationStatus: doc.verification_status,
        uploadedAt: doc.uploaded_at.toISOString(),
      };
    });

    if (!saved) return notFound("Customer not found.");
    return NextResponse.json({ document: saved }, { status: 201 });
  } catch (error) {
    if (error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Access denied", error.message);
    }
    return serviceErrorResponse(error, "Unable to upload customer document");
  }
}
