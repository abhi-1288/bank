import "server-only";
import type { PoolClient } from "pg";
import type { Session } from "@/lib/auth/session";
import { formatAccountNumber } from "@/lib/bank-engine/math";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { assertBranchAccess, BranchScopeError, requireBranchScope } from "@/lib/banking/branch-scope";
import { isCustomerOperativeAccountProduct } from "@/lib/banking/customer-products";
import { withTenant } from "@/lib/db/pool";
import { assertNotSelfApproval, hasPermission } from "@/lib/rbac/permissions";
import { newId } from "@/lib/utils";

export class WorkflowError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "WorkflowError";
  }
}

export interface OpenAccountInput {
  customerId: string;
  productId?: string;
  productIds?: string[];
  branchId?: string;
  nomineeName?: string;
  nomineeRelation?: string;
  nomineeDob?: string;
  nomineeAddress?: string;
  openingDepositRupees?: number;
  notes?: string;
  submitForApproval?: boolean;
}

export interface Customer360Result {
  customer: {
    id: string;
    customerNo: string;
    userId: string | null;
    fullName: string;
    customerType: string;
    status: string;
    kycStatus: string;
    riskClass: string;
    dob: string | null;
    gender: string | null;
    nationality: string | null;
    category: string | null;
    email: string | null;
    mobile: string | null;
    residentialAddress: string | null;
    permanentAddress: string | null;
    city: string | null;
    district: string | null;
    state: string | null;
    pinCode: string | null;
    occupation: string | null;
    annualIncomePaise: number;
    panMasked: string | null;
    signatureSerialNo: string | null;
    photoDocumentId: string | null;
    signatureDocumentId: string | null;
    nomineeName: string | null;
    nomineeRelation: string | null;
    nomineeDob: string | null;
    nomineeAddress: string | null;
    userStatus: string | null;
    branchId: string | null;
    branchName: string | null;
    branchCode: string | null;
    branchIfsc: string | null;
    hasCredentials: boolean;
    kycSubmittedAt: string | null;
    kycVerifiedAt: string | null;
    createdBy: string | null;
    approvedBy: string | null;
    createdAt: string | null;
  };
  accounts: Array<{
    id: string;
    accountNumber: string;
    ifsc: string;
    currency: string;
    ledgerBalancePaise: number;
    holdBalancePaise: number;
    lienBalancePaise: number;
    openingDepositPaise: number;
    status: string;
    freezeMode: string;
    nomineeName: string | null;
    nomineeRelation: string | null;
    openedAt: string | null;
    approvedAt: string | null;
    approvedBy: string | null;
    productId: string | null;
    productCode: string | null;
    productName: string | null;
    productCategory: string | null;
    branchName: string | null;
    branchCode: string | null;
  }>;
  deposits: Array<{
    id: string;
    type: string;
    certificateNo: string;
    principalPaise: number;
    tenureMonths: number;
    interestRateBps: number;
    maturityDate: string | null;
    maturityAmountPaise: number;
    status: string;
  }>;
  loans: Array<{
    id: string;
    loanNo: string;
    productName: string;
    principalPaise: number;
    outstandingPaise: number;
    interestRateBps: number;
    emiPaise: number;
    status: string;
    nextDueDate: string | null;
  }>;
  cards: Array<{
    id: string;
    type: string;
    maskedNumber: string;
    network: string;
    status: string;
    accountId: string;
  }>;
  chequeBooks: Array<{
    id: string;
    accountId: string;
    startSerial: number;
    endSerial: number;
    leavesUsed: number;
    status: string;
    requestedAt: string | null;
  }>;
  transactions: Array<{
    id: string;
    journalId: string;
    reference: string;
    channel: string;
    narration: string;
    accountNumber: string | null;
    debitPaise: number;
    creditPaise: number;
    status: string;
    postedAt: string | null;
  }>;
  documents: Array<{
    id: string;
    documentType: string;
    documentRefMask: string | null;
    originalFilename: string | null;
    mimeType: string;
    sizeBytes: number;
    verificationStatus: string;
    verifiedBy: string | null;
    rejectionReason: string | null;
    uploadedAt: string | null;
  }>;
  serviceRequests: Array<{
    id: string;
    requestRef: string;
    category: string;
    subject: string;
    description: string;
    priority: string;
    status: string;
    createdByName: string | null;
    resolutionNote: string | null;
    createdAt: string | null;
    resolvedAt: string | null;
  }>;
  approvals: Array<{
    id: string;
    actionType: string;
    title: string;
    summary: string | null;
    amountPaise: number | null;
    status: string;
    makerName: string;
    checkerName: string | null;
    comment: string | null;
    createdAt: string | null;
    decidedAt: string | null;
  }>;
  activity: Array<{
    id: string;
    action: string;
    entityType: string | null;
    entityId: string | null;
    actorName: string | null;
    createdAt: string | null;
  }>;
  products: Array<{
    id: string;
    code: string;
    productTypeCode: string;
    name: string;
    category: string;
    interestRateBps: number;
    minBalancePaise: number;
    approvalRequired: boolean;
  }>;
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const str = String(value);
  return str || null;
}

function toDateOnly(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

/** Loads complete Customer 360 profile scoped to tenant and (for BRANCH staff) assigned branch. */
export async function loadCustomer360(session: Session, customerId: string): Promise<Customer360Result> {
  if (!session.tenantId) throw new WorkflowError(403, "TENANT_REQUIRED", "A bank tenant session is required.");
  const tenantId = session.tenantId;

  return withTenant(tenantId, async (client) => {
    const custRes = await client.query(
      `SELECT c.customer_id, c.customer_no, c.user_id, c.full_name, c.customer_type,
              c.status, c.kyc_status, c.risk_class, c.dob, c.gender, c.nationality, c.category,
              c.residential_address, c.permanent_address, c.city, c.district, c.state, c.pin_code,
              c.occupation, c.annual_income_paise, c.pan_masked, c.signature_serial_no,
              c.nominee_name, c.nominee_relation, c.nominee_dob, c.nominee_address,
              c.kyc_submitted_at, c.kyc_verified_at, c.created_by, c.approved_by,
              c.primary_branch_id, c.created_at,
              COALESCE(u.email, c.email) AS email,
              COALESCE(NULLIF(u.mobile, ''), NULLIF(c.mobile, '')) AS mobile,
              u.status AS user_status,
              b.name AS branch_name, b.branch_code, b.ifsc AS branch_ifsc,
              EXISTS (
                SELECT 1 FROM banking.credentials cr
                 WHERE cr.tenant_id = c.tenant_id AND cr.user_id = c.user_id
              ) AS has_credentials
         FROM banking.customers c
         LEFT JOIN banking.users u ON u.tenant_id = c.tenant_id AND u.user_id = c.user_id
         LEFT JOIN banking.branches b ON b.tenant_id = c.tenant_id AND b.branch_id = c.primary_branch_id
        WHERE c.tenant_id = $1 AND c.customer_id = $2
        LIMIT 1`,
      [tenantId, customerId],
    );

    const c = custRes.rows[0];
    if (!c) throw new WorkflowError(404, "CUSTOMER_NOT_FOUND", "Customer not found for this bank.");

    // Strict branch scope check for BRANCH portal employees
    await assertBranchAccess(client, session, c.primary_branch_id);

    const [
      accountsRes,
      depositsRes,
      loansRes,
      cardsRes,
      chequesRes,
      docsRes,
      serviceRes,
      activityRes,
      productsRes,
    ] = await Promise.all([
      client.query(
        `SELECT a.id, a.account_number, a.ifsc, a.currency, a.ledger_balance_paise,
                a.hold_balance_paise, a.lien_balance_paise, a.opening_deposit_paise,
                a.status, a.freeze_mode, a.nominee_name, a.nominee_relation,
                a.opened_at, a.approved_at, a.approved_by,
                p.id AS product_id, p.code AS product_code, p.name AS product_name, p.category AS product_category,
                b.name AS branch_name, b.branch_code
           FROM public.bank_accounts a
           LEFT JOIN public.banking_products p ON p.tenant_id = a.tenant_id AND p.id = a.product_id
           LEFT JOIN banking.branches b ON b.tenant_id = a.tenant_id AND b.branch_id = a.home_branch_id
          WHERE a.tenant_id = $1 AND a.customer_id = $2
          ORDER BY a.opened_at ASC`,
        [tenantId, customerId],
      ),
      client.query(
        `SELECT id, type, certificate_no, principal_or_installment_paise, tenure_months,
                interest_rate_bps, maturity_date, maturity_amount_paise, status
           FROM public.deposits
          WHERE tenant_id = $1 AND customer_id = $2
          ORDER BY created_at DESC LIMIT 30`,
        [tenantId, customerId],
      ),
      client.query(
        `SELECT id, loan_no, product_name, principal_paise, outstanding_paise,
                interest_rate_bps, emi_paise, status, next_due_date
           FROM public.loans
          WHERE tenant_id = $1 AND customer_id = $2
          ORDER BY created_at DESC LIMIT 30`,
        [tenantId, customerId],
      ),
      client.query(
        `SELECT id, type, masked_number, network, status, account_id
           FROM public.cards
          WHERE tenant_id = $1 AND customer_id = $2
          LIMIT 30`,
        [tenantId, customerId],
      ),
      client.query(
        `SELECT id, account_id, start_serial, end_serial, leaves_used, status, requested_at
           FROM public.cheque_books
          WHERE tenant_id = $1 AND customer_id = $2
          ORDER BY requested_at DESC LIMIT 30`,
        [tenantId, customerId],
      ),
      client.query(
        `SELECT document_id, document_type, document_ref_mask, original_filename,
                mime_type, size_bytes, verification_status, verified_by, rejection_reason, uploaded_at
           FROM banking.customer_documents
          WHERE tenant_id = $1 AND customer_id = $2
          ORDER BY uploaded_at DESC LIMIT 50`,
        [tenantId, customerId],
      ),
      client.query(
        `SELECT request_id, request_ref, category, subject, description, priority, status,
                created_by_name, resolution_note, created_at, resolved_at
           FROM banking.service_requests
          WHERE tenant_id = $1 AND customer_id = $2
          ORDER BY created_at DESC LIMIT 40`,
        [tenantId, customerId],
      ),
      client.query(
        `SELECT event_id, action, entity_type, entity_id, payload_json, created_at
           FROM banking.audit_events
          WHERE tenant_id = $1
            AND ((entity_type = 'CUSTOMER' AND (entity_id = $2 OR entity_id = $3))
                 OR (payload_json->>'customerId') = $3)
          ORDER BY created_at DESC LIMIT 50`,
        [tenantId, c.customer_no, customerId],
      ),
      client.query(
        `SELECT id, code, product_type_code, name, category, interest_rate_bps, min_balance_paise, approval_required
           FROM public.banking_products
          WHERE tenant_id = $1 AND status = 'ACTIVE'
          ORDER BY CASE WHEN category = 'DEPOSIT' THEN 0 ELSE 1 END, product_type_code ASC, name ASC`,
        [tenantId],
      ),
    ]);

    const accountNumbers = accountsRes.rows.map((a) => a.account_number as string).filter(Boolean);
    const accountIds = accountsRes.rows.map((a) => a.id as string).filter(Boolean);

    const [txnsRes, approvalsRes] = await Promise.all([
      accountNumbers.length
        ? client.query(
            `SELECT jl.id, je.id AS journal_id, je.reference, je.channel, je.narration,
                    jl.account_number, jl.debit_paise, jl.credit_paise, je.status, je.posted_at
               FROM public.journal_lines jl
               JOIN public.journal_entries je
                 ON je.tenant_id = jl.tenant_id AND je.id = jl.journal_id
              WHERE jl.tenant_id = $1 AND jl.account_number = ANY($2::varchar[])
              ORDER BY je.posted_at DESC LIMIT 50`,
            [tenantId, accountNumbers],
          )
        : Promise.resolve({ rows: [] as Record<string, unknown>[] }),
      client.query(
        `SELECT id, action_type, title, summary, amount_paise, status,
                maker_name, checker_name, comment, created_at, decided_at
           FROM public.approval_requests
          WHERE tenant_id = $1
            AND (
              entity_id = $2
              OR entity_id = $3
              OR (payload_json->>'customerId') = $2
              OR (array_length($4::text[], 1) IS NOT NULL AND entity_id = ANY($4::text[]))
            )
          ORDER BY created_at DESC LIMIT 50`,
        [tenantId, customerId, c.customer_no, accountIds.length ? accountIds : null],
      ),
    ]);

    const photoDoc = docsRes.rows.find((d) => d.document_type === "CUSTOMER_PHOTO");
    const sigDoc = docsRes.rows.find((d) => d.document_type === "SIGNATURE_PHOTO");

    return {
      customer: {
        id: c.customer_id,
        customerNo: c.customer_no,
        userId: c.user_id,
        fullName: c.full_name,
        customerType: c.customer_type,
        status: c.status,
        kycStatus: c.kyc_status ?? (c.status === "ACTIVE" ? "VERIFIED" : "PENDING"),
        riskClass: c.risk_class ?? "LOW",
        dob: toDateOnly(c.dob),
        gender: c.gender ?? null,
        nationality: c.nationality ?? null,
        category: c.category ?? null,
        email: c.email ?? null,
        mobile: c.mobile ?? null,
        residentialAddress: c.residential_address ?? null,
        permanentAddress: c.permanent_address ?? null,
        city: c.city ?? null,
        district: c.district ?? null,
        state: c.state ?? null,
        pinCode: c.pin_code ?? null,
        occupation: c.occupation ?? null,
        annualIncomePaise: Number(c.annual_income_paise ?? 0),
        panMasked: c.pan_masked ?? null,
        signatureSerialNo: c.signature_serial_no ?? null,
        photoDocumentId: photoDoc?.document_id ?? null,
        signatureDocumentId: sigDoc?.document_id ?? null,
        nomineeName: c.nominee_name ?? null,
        nomineeRelation: c.nominee_relation ?? null,
        nomineeDob: toDateOnly(c.nominee_dob),
        nomineeAddress: c.nominee_address ?? null,
        userStatus: c.user_status ?? null,
        branchId: c.primary_branch_id ?? null,
        branchName: c.branch_name ?? null,
        branchCode: c.branch_code ?? null,
        branchIfsc: c.branch_ifsc ?? null,
        hasCredentials: Boolean(c.has_credentials),
        kycSubmittedAt: toIso(c.kyc_submitted_at),
        kycVerifiedAt: toIso(c.kyc_verified_at),
        createdBy: c.created_by ?? null,
        approvedBy: c.approved_by ?? null,
        createdAt: toIso(c.created_at),
      },
      accounts: accountsRes.rows.map((a) => ({
        id: a.id,
        accountNumber: a.account_number,
        ifsc: a.ifsc,
        currency: a.currency,
        ledgerBalancePaise: Number(a.ledger_balance_paise ?? 0),
        holdBalancePaise: Number(a.hold_balance_paise ?? 0),
        lienBalancePaise: Number(a.lien_balance_paise ?? 0),
        openingDepositPaise: Number(a.opening_deposit_paise ?? 0),
        status: a.status,
        freezeMode: a.freeze_mode ?? "NONE",
        nomineeName: a.nominee_name ?? null,
        nomineeRelation: a.nominee_relation ?? null,
        openedAt: toIso(a.opened_at),
        approvedAt: toIso(a.approved_at),
        approvedBy: a.approved_by ?? null,
        productId: a.product_id ?? null,
        productCode: a.product_code ?? null,
        productName: a.product_name ?? null,
        productCategory: a.product_category ?? null,
        branchName: a.branch_name ?? null,
        branchCode: a.branch_code ?? null,
      })),
      deposits: depositsRes.rows.map((d) => ({
        id: d.id,
        type: d.type,
        certificateNo: d.certificate_no,
        principalPaise: Number(d.principal_or_installment_paise ?? 0),
        tenureMonths: Number(d.tenure_months ?? 0),
        interestRateBps: Number(d.interest_rate_bps ?? 0),
        maturityDate: toDateOnly(d.maturity_date),
        maturityAmountPaise: Number(d.maturity_amount_paise ?? 0),
        status: d.status,
      })),
      loans: loansRes.rows.map((l) => ({
        id: l.id,
        loanNo: l.loan_no,
        productName: l.product_name,
        principalPaise: Number(l.principal_paise ?? 0),
        outstandingPaise: Number(l.outstanding_paise ?? 0),
        interestRateBps: Number(l.interest_rate_bps ?? 0),
        emiPaise: Number(l.emi_paise ?? 0),
        status: l.status,
        nextDueDate: toDateOnly(l.next_due_date),
      })),
      cards: cardsRes.rows.map((card) => ({
        id: card.id,
        type: card.type,
        maskedNumber: card.masked_number,
        network: card.network,
        status: card.status,
        accountId: card.account_id,
      })),
      chequeBooks: chequesRes.rows.map((ch) => ({
        id: ch.id,
        accountId: ch.account_id,
        startSerial: Number(ch.start_serial),
        endSerial: Number(ch.end_serial),
        leavesUsed: Number(ch.leaves_used ?? 0),
        status: ch.status,
        requestedAt: toIso(ch.requested_at),
      })),
      transactions: txnsRes.rows.map((t) => ({
        id: String(t.id),
        journalId: String(t.journal_id),
        reference: String(t.reference),
        channel: String(t.channel),
        narration: String(t.narration),
        accountNumber: t.account_number ? String(t.account_number) : null,
        debitPaise: Number(t.debit_paise ?? 0),
        creditPaise: Number(t.credit_paise ?? 0),
        status: String(t.status),
        postedAt: toIso(t.posted_at),
      })),
      documents: docsRes.rows.map((d) => ({
        id: d.document_id,
        documentType: d.document_type,
        documentRefMask: d.document_ref_mask ?? null,
        originalFilename: d.original_filename ?? null,
        mimeType: d.mime_type,
        sizeBytes: Number(d.size_bytes ?? 0),
        verificationStatus: d.verification_status,
        verifiedBy: d.verified_by ?? null,
        rejectionReason: d.rejection_reason ?? null,
        uploadedAt: toIso(d.uploaded_at),
      })),
      serviceRequests: serviceRes.rows.map((s) => ({
        id: s.request_id,
        requestRef: s.request_ref,
        category: s.category,
        subject: s.subject,
        description: s.description,
        priority: s.priority,
        status: s.status,
        createdByName: s.created_by_name ?? null,
        resolutionNote: s.resolution_note ?? null,
        createdAt: toIso(s.created_at),
        resolvedAt: toIso(s.resolved_at),
      })),
      approvals: approvalsRes.rows.map((a) => ({
        id: a.id,
        actionType: a.action_type,
        title: a.title,
        summary: a.summary ?? null,
        amountPaise: a.amount_paise === null ? null : Number(a.amount_paise),
        status: a.status,
        makerName: a.maker_name,
        checkerName: a.checker_name ?? null,
        comment: a.comment ?? null,
        createdAt: toIso(a.created_at),
        decidedAt: toIso(a.decided_at),
      })),
      activity: activityRes.rows.map((a) => ({
        id: a.event_id,
        action: a.action,
        entityType: a.entity_type ?? null,
        entityId: a.entity_id ?? null,
        actorName:
          a.payload_json && typeof a.payload_json.actorName === "string"
            ? a.payload_json.actorName
            : null,
        createdAt: toIso(a.created_at),
      })),
      products: productsRes.rows.map((p) => ({
        id: p.id,
        code: p.code,
        productTypeCode: p.product_type_code,
        name: p.name,
        category: p.category,
        interestRateBps: Number(p.interest_rate_bps ?? 0),
        minBalancePaise: Number(p.min_balance_paise ?? 0),
        approvalRequired: Boolean(p.approval_required),
      })),
    };
  });
}

async function generateAccountNumber(
  client: PoolClient,
  tenantId: string,
  branchCode: string,
  productTypeCode: string,
): Promise<string> {
  const cfgRes = await client.query<{
    branch_prefix_digits: number;
    product_code_digits: number;
    internal_prefix: string;
    sequence_digits: number;
  }>(
    `SELECT branch_prefix_digits, product_code_digits, internal_prefix, sequence_digits
       FROM public.account_number_configs
      WHERE tenant_id = $1
      LIMIT 1`,
    [tenantId],
  );
  const cfg = cfgRes.rows[0] ?? {
    branch_prefix_digits: 3,
    product_code_digits: 2,
    internal_prefix: "00",
    sequence_digits: 6,
  };

  const digitsOnly = branchCode.replace(/\D/g, "");
  const branchPrefix = (digitsOnly || "001")
    .slice(-cfg.branch_prefix_digits)
    .padStart(cfg.branch_prefix_digits, "0");
  const productCode = productTypeCode
    .replace(/\D/g, "")
    .slice(-cfg.product_code_digits)
    .padStart(cfg.product_code_digits, "0");

  const seqRes = await client.query<{ last_value: string }>(
    `INSERT INTO public.account_sequences (tenant_id, branch_prefix, product_code, last_value)
     VALUES ($1, $2, $3, 1)
     ON CONFLICT (tenant_id, branch_prefix, product_code)
     DO UPDATE SET last_value = account_sequences.last_value + 1
     RETURNING last_value`,
    [tenantId, branchPrefix, productCode],
  );

  return formatAccountNumber({
    branchPrefix,
    productTypeCode: productCode,
    internalPrefix: cfg.internal_prefix,
    sequenceDigits: cfg.sequence_digits,
    sequence: Number(seqRes.rows[0].last_value),
  });
}

/**
 * Shared service for opening/requesting a bank account linked to an existing customer.
 * Zero duplicate banking.users / banking.customers rows.
 * Enforces tenant isolation, branch scoping, KYC approval gate, and maker-checker workflow.
 */
export async function openAccountForCustomer(session: Session, input: OpenAccountInput) {
  if (!session.tenantId) throw new WorkflowError(403, "TENANT_REQUIRED", "A bank tenant session is required.");
  const tenantId = session.tenantId;
  const actor = auditActor(session);
  const openingDepositRupees = input.openingDepositRupees ?? 500;
  const openingDepositPaise = Math.round(openingDepositRupees * 100);
  const minimumRequiredPaiseBase = 500 * 100; // ₹500 INR floor
  if (openingDepositPaise < minimumRequiredPaiseBase) {
    throw new WorkflowError(
      400,
      "MINIMUM_OPENING_BALANCE",
      "Minimum opening balance for a new account is ₹500.00 (INR).",
    );
  }

  return withTenant(tenantId, async (client) => {
    const custRes = await client.query<{
      customer_id: string;
      customer_no: string;
      full_name: string;
      status: string;
      kyc_status: string | null;
      primary_branch_id: string | null;
      nominee_name: string | null;
      nominee_relation: string | null;
      nominee_dob: Date | string | null;
      nominee_address: string | null;
    }>(
      `SELECT customer_id, customer_no, full_name, status, kyc_status, primary_branch_id,
              nominee_name, nominee_relation, nominee_dob, nominee_address
         FROM banking.customers
        WHERE tenant_id = $1 AND customer_id = $2
        LIMIT 1`,
      [tenantId, input.customerId],
    );
    const customer = custRes.rows[0];
    if (!customer) throw new WorkflowError(404, "CUSTOMER_NOT_FOUND", "Customer not found.");

    // Strict branch scope enforcement — never trust client branchId for BRANCH portal staff
    const scopeBranchId = await requireBranchScope(client, session);
    if (scopeBranchId && customer.primary_branch_id !== scopeBranchId) {
      throw new WorkflowError(403, "CROSS_BRANCH_ACCESS_DENIED", "You cannot open accounts for customers of another branch.");
    }

    // Require approved KYC before opening/activating an account
    const isKycVerified = customer.status === "ACTIVE" || customer.kyc_status === "VERIFIED";
    if (!isKycVerified) {
      throw new WorkflowError(
        400,
        "KYC_APPROVAL_REQUIRED",
        "Customer KYC must be approved by an authorized checker before opening an account.",
      );
    }

    // Resolve every requested product. Each product gets its own bank_accounts row
    // (its own account number), so a customer can hold FD, RD, Saving, Current etc.
    const productIds: string[] = [];
    if (input.productIds?.length) {
      for (const id of input.productIds) if (!productIds.includes(id)) productIds.push(id);
    } else if (input.productId) productIds.push(input.productId);
    if (productIds.length === 0) {
      throw new WorkflowError(400, "PRODUCT_NOT_FOUND", "At least one banking product is required.");
    }

    const productRes = await client.query<{
      id: string;
      code: string;
      product_type_code: string;
      name: string;
      category: string;
      min_balance_paise: string;
      approval_required: boolean;
      status: string;
    }>(
      `SELECT id, code, product_type_code, name, category, min_balance_paise, approval_required, status
         FROM public.banking_products
        WHERE tenant_id = $1 AND id = ANY($2::uuid[])`,
      [tenantId, productIds],
    );
    const products = productRes.rows;
    if (products.length !== productIds.length || products.some((p) => p.status !== "ACTIVE")) {
      throw new WorkflowError(400, "PRODUCT_NOT_FOUND", "One or more selected banking products are not active or do not exist.");
    }
    if (
      session.portal === "CUSTOMER" &&
      products.some(
        (product) =>
          !isCustomerOperativeAccountProduct({
            category: product.category,
            productTypeCode: product.product_type_code,
          }),
      )
    ) {
      throw new WorkflowError(
        403,
        "CUSTOMER_PRODUCT_NOT_AVAILABLE",
        "Customer self-service account opening is available only for savings and current account products.",
      );
    }

    const requiredMinByProduct = new Map<string, number>();
    for (const product of products) {
      const requiredMinPaise = Math.max(minimumRequiredPaiseBase, Number(product.min_balance_paise ?? 0));
      requiredMinByProduct.set(product.id, requiredMinPaise);
      if (openingDepositPaise < requiredMinPaise) {
        throw new WorkflowError(
          400,
          "MINIMUM_OPENING_BALANCE",
          `Minimum opening balance for ${product.name} is ₹${(requiredMinPaise / 100).toFixed(2)} (INR).`,
        );
      }
    }

    // For BRANCH employees, always force the employee's assigned branch (ignore client branchId)
    const targetBranchId = scopeBranchId ?? input.branchId ?? customer.primary_branch_id;
    const branchRes = targetBranchId
      ? await client.query<{ branch_id: string; branch_code: string; ifsc: string; name: string }>(
          `SELECT branch_id, branch_code, ifsc, name
             FROM banking.branches
            WHERE tenant_id = $1 AND branch_id = $2
            LIMIT 1`,
          [tenantId, targetBranchId],
        )
      : await client.query<{ branch_id: string; branch_code: string; ifsc: string; name: string }>(
          `SELECT branch_id, branch_code, ifsc, name
             FROM banking.branches
            WHERE tenant_id = $1 AND status = 'ACTIVE'
            ORDER BY created_at ASC
            LIMIT 1`,
          [tenantId],
        );
    const branch = branchRes.rows[0];
    if (!branch) throw new WorkflowError(400, "BRANCH_NOT_FOUND", "No active branch is available to open this account.");

    const nomineeName = input.nomineeName?.trim() || customer.nominee_name || null;
    const nomineeRelation = input.nomineeRelation?.trim() || customer.nominee_relation || null;
    const nomineeDob = input.nomineeDob?.trim() || toDateOnly(customer.nominee_dob) || null;
    const nomineeAddress = input.nomineeAddress?.trim() || customer.nominee_address || null;

    const createdAccounts: Array<{
      id: string;
      customerId: string;
      customerNo: string;
      accountNumber: string;
      ifsc: string;
      status: string;
      ledgerBalancePaise: number;
      openingDepositPaise: number;
      productName: string;
      branchName: string;
      openedAt: string;
      approvalId: string | null;
    }> = [];

    for (const product of products) {
      const accountNumber = await generateAccountNumber(client, tenantId, branch.branch_code, product.product_type_code);

      // Branch portal account openings & products requiring approval always go through maker-checker
      const needsApproval = session.portal === "BRANCH" || product.approval_required || input.submitForApproval === true;
      const initialStatus = needsApproval ? "PENDING_APPROVAL" : "ACTIVE";

      const inserted = await client.query<{
        id: string;
        account_number: string;
        ifsc: string;
        status: string;
        ledger_balance_paise: string;
        opening_deposit_paise: string;
        opened_at: Date;
      }>(
        `INSERT INTO public.bank_accounts
           (tenant_id, customer_id, home_branch_id, opening_branch_id, servicing_branch_id,
            product_id, account_number, ifsc, currency, ledger_balance_paise, opening_deposit_paise,
            nominee_name, nominee_relation, nominee_dob, nominee_address, created_by, status)
         VALUES ($1,$2,$3,$3,$3,$4,$5,$6,'INR',0,$7,$8,$9,$10::date,$11,$12,$13)
         RETURNING id, account_number, ifsc, status, ledger_balance_paise, opening_deposit_paise, opened_at`,
        [
          tenantId,
          customer.customer_id,
          branch.branch_id,
          product.id,
          accountNumber,
          branch.ifsc,
          openingDepositPaise,
          nomineeName,
          nomineeRelation,
          nomineeDob,
          nomineeAddress,
          actor.actorName,
          initialStatus,
        ],
      );
      const acct = inserted.rows[0];

      let approvalId: string | null = null;
      if (needsApproval) {
        const apprRes = await client.query<{ id: string }>(
          `INSERT INTO public.approval_requests
             (tenant_id, branch_id, action_type, title, summary, amount_paise,
              entity_type, entity_id, maker_user_id, maker_name, status, payload_json)
           VALUES ($1,$2,'ACCOUNT_OPEN',$3,$4,$5,'ACCOUNT',$6,$7,$8,'PENDING',$9::jsonb)
           RETURNING id`,
          [
            tenantId,
            branch.branch_id,
            `Account opening: ${product.name} · ${customer.full_name}`,
            `${customer.customer_no} → ${acct.account_number} (${branch.name}, IFSC ${branch.ifsc})`,
            openingDepositPaise > 0 ? openingDepositPaise : null,
            acct.id,
            session.userId ?? "SYSTEM",
            actor.actorName,
            JSON.stringify({
              customerId: customer.customer_id,
              customerNo: customer.customer_no,
              accountId: acct.id,
              accountNumber: acct.account_number,
              productId: product.id,
              productCode: product.code,
              productName: product.name,
              openingDepositPaise,
              notes: input.notes?.trim() || null,
            }),
          ],
        );
        approvalId = apprRes.rows[0].id;
      } else if (openingDepositPaise > 0) {
        await postOpeningDepositJournal(client, tenantId, branch.branch_id, acct.id, acct.account_number, openingDepositPaise, actor.actorName);
      }

      await writeAuditEvent(
        client,
        tenantId,
        actor,
        needsApproval ? "ACCOUNT.OPEN_REQUESTED" : "ACCOUNT.OPENED",
        "CUSTOMER",
        customer.customer_no,
        {
          customerId: customer.customer_id,
          accountId: acct.id,
          accountNumber: acct.account_number,
          productCode: product.code,
          productName: product.name,
          branchId: branch.branch_id,
          ifsc: branch.ifsc,
          openingDepositPaise,
          approvalId,
          status: initialStatus,
        },
      );

      createdAccounts.push({
        id: acct.id,
        customerId: customer.customer_id,
        customerNo: customer.customer_no,
        accountNumber: acct.account_number,
        ifsc: acct.ifsc,
        status: acct.status,
        ledgerBalancePaise: needsApproval ? 0 : openingDepositPaise,
        openingDepositPaise,
        productName: product.name,
        branchName: branch.name,
        openedAt: acct.opened_at.toISOString(),
        approvalId,
      });
    }

    const first = createdAccounts[0];
    return {
      account: {
        id: first.id,
        customerId: first.customerId,
        customerNo: first.customerNo,
        accountNumber: first.accountNumber,
        ifsc: first.ifsc,
        status: first.status,
        ledgerBalancePaise: first.ledgerBalancePaise,
        openingDepositPaise: first.openingDepositPaise,
        productName: first.productName,
        branchName: first.branchName,
        openedAt: first.openedAt,
        approvalId: first.approvalId,
      },
      accounts: createdAccounts,
    };
  });
}

async function postOpeningDepositJournal(
  client: PoolClient,
  tenantId: string,
  branchId: string,
  accountId: string,
  accountNumber: string,
  amountPaise: number,
  postedBy: string,
) {
  if (amountPaise <= 0) return;
  const ref = `OPN-${Date.now().toString(36).toUpperCase()}-${newId().slice(0, 4).toUpperCase()}`;
  const jeRes = await client.query<{ id: string }>(
    `INSERT INTO public.journal_entries
       (tenant_id, branch_id, reference, idempotency_key, channel, narration, posted_by, status)
     VALUES ($1,$2,$3,$4,'BRANCH',$5,$6,'POSTED')
     RETURNING id`,
    [
      tenantId,
      branchId,
      ref,
      `opening-deposit:${accountId}`,
      `Opening deposit for account ${accountNumber}`,
      postedBy,
    ],
  );
  const journalId = jeRes.rows[0].id;
  await client.query(
    `INSERT INTO public.journal_lines (tenant_id, journal_id, ledger_account_code, account_number, debit_paise, credit_paise)
     VALUES
       ($1,$2,'1000',NULL,$3,0),
       ($1,$2,'2000',$4,0,$3)`,
    [tenantId, journalId, amountPaise, accountNumber],
  );
  await client.query(
    `UPDATE public.bank_accounts
        SET ledger_balance_paise = ledger_balance_paise + $3
      WHERE tenant_id = $1 AND id = $2`,
    [tenantId, accountId, amountPaise],
  );
}

/** Submits (or resubmits) a customer's KYC package for maker-checker verification. */
export async function submitCustomerKyc(session: Session, customerId: string, note?: string) {
  if (!session.tenantId) throw new WorkflowError(403, "TENANT_REQUIRED", "A bank tenant session is required.");
  const tenantId = session.tenantId;
  const actor = auditActor(session);

  return withTenant(tenantId, async (client) => {
    const custRes = await client.query<{
      customer_id: string;
      customer_no: string;
      full_name: string;
      primary_branch_id: string | null;
      status: string;
      kyc_status: string | null;
    }>(
      `SELECT customer_id, customer_no, full_name, primary_branch_id, status, kyc_status
         FROM banking.customers
        WHERE tenant_id = $1 AND customer_id = $2
        LIMIT 1`,
      [tenantId, customerId],
    );
    const customer = custRes.rows[0];
    if (!customer) throw new WorkflowError(404, "CUSTOMER_NOT_FOUND", "Customer not found.");
    await assertBranchAccess(client, session, customer.primary_branch_id);

    if (customer.status === "ACTIVE" && customer.kyc_status === "VERIFIED") {
      throw new WorkflowError(400, "KYC_ALREADY_VERIFIED", "This customer's KYC is already verified.");
    }

    await client.query(
      `UPDATE banking.customers
          SET kyc_status = 'SUBMITTED', status = 'KYC_PENDING', kyc_submitted_at = now(), updated_at = now()
        WHERE tenant_id = $1 AND customer_id = $2`,
      [tenantId, customerId],
    );

    const existingPending = await client.query<{ id: string }>(
      `SELECT id FROM public.approval_requests
        WHERE tenant_id = $1 AND action_type = 'KYC_VERIFY' AND entity_id = $2 AND status = 'PENDING'
        LIMIT 1`,
      [tenantId, customerId],
    );

    let approvalId = existingPending.rows[0]?.id ?? null;
    if (!approvalId) {
      const appr = await client.query<{ id: string }>(
        `INSERT INTO public.approval_requests
           (tenant_id, branch_id, action_type, title, summary, entity_type, entity_id,
            maker_user_id, maker_name, status, payload_json)
         VALUES ($1,$2,'KYC_VERIFY',$3,$4,'CUSTOMER',$5,$6,$7,'PENDING',$8::jsonb)
         RETURNING id`,
        [
          tenantId,
          customer.primary_branch_id,
          `KYC verification: ${customer.full_name}`,
          note?.trim() || `CIF ${customer.customer_no} submitted for branch KYC verification.`,
          customerId,
          session.userId ?? "SYSTEM",
          actor.actorName,
          JSON.stringify({ customerId, customerNo: customer.customer_no, note: note?.trim() || null }),
        ],
      );
      approvalId = appr.rows[0].id;
    }

    await writeAuditEvent(client, tenantId, actor, "CUSTOMER.KYC_SUBMITTED", "CUSTOMER", customer.customer_no, {
      customerId,
      approvalId,
      note: note?.trim() || null,
    });

    return { ok: true, approvalId, kycStatus: "SUBMITTED" as const };
  });
}

/**
 * Shared maker-checker approval executor used by BOTH Branch and Head Office approval endpoints.
 * Enforces permission checks per actionType, strict branch scope, self-approval denial,
 * and atomic domain state transitions (KYC activation & Account activation + opening deposit).
 */
export async function decideApprovalRequest(
  session: Session,
  permissions: readonly string[],
  input: { approvalId: string; decision: "APPROVED" | "REJECTED"; comment?: string },
  options?: { allowWorkflowManageOverride?: boolean },
) {
  if (!session.tenantId) throw new WorkflowError(403, "TENANT_REQUIRED", "A bank tenant session is required.");
  const tenantId = session.tenantId;
  const actor = auditActor(session);

  return withTenant(tenantId, async (client) => {
    const existing = await client.query<{
      id: string;
      branch_id: string | null;
      status: string;
      maker_user_id: string;
      action_type: string;
      entity_type: string;
      entity_id: string;
      payload_json: Record<string, unknown> | null;
    }>(
      `SELECT id, branch_id, status, maker_user_id, action_type, entity_type, entity_id, payload_json
         FROM public.approval_requests
        WHERE tenant_id = $1 AND id = $2
        FOR UPDATE`,
      [tenantId, input.approvalId],
    );
    const row = existing.rows[0];
    if (!row) throw new WorkflowError(404, "APPROVAL_NOT_FOUND", "Approval request not found.");
    if (row.status !== "PENDING") {
      throw new WorkflowError(400, "APPROVAL_ALREADY_DECIDED", `This request was already ${row.status}.`);
    }

    // Strict branch scope for BRANCH staff
    await assertBranchAccess(client, session, row.branch_id);

    // Action-specific authorization check (tenant workflow managers may oversee any queue item)
    const workflowOverride =
      Boolean(options?.allowWorkflowManageOverride) && hasPermission(permissions, "tenant.workflow.manage");
    if (!workflowOverride) {
      if (row.action_type === "KYC_VERIFY" && !hasPermission(permissions, "tenant.customer.verify")) {
        throw new WorkflowError(403, "FORBIDDEN", "You do not have permission to verify customer KYC.");
      }
      if (row.action_type === "ACCOUNT_OPEN" && !hasPermission(permissions, "tenant.account.approve")) {
        throw new WorkflowError(403, "FORBIDDEN", "You do not have permission to approve account openings.");
      }
    }

    // Maker-checker conflict prevention (maker can never approve/reject own restricted request)
    if (!session.userId) {
      throw new WorkflowError(403, "SELF_APPROVAL_DENIED", "Actor identity required for approval decision.");
    }
    try {
      assertNotSelfApproval(session.userId, row.maker_user_id, row.action_type);
    } catch {
      throw new WorkflowError(
        403,
        "SELF_APPROVAL_DENIED",
        "Maker-checker policy violation: you cannot approve or reject your own request.",
      );
    }

    const updated = await client.query<{
      id: string;
      status: string;
      checker_name: string | null;
      decided_at: Date;
    }>(
      `UPDATE public.approval_requests
          SET status = $3, checker_user_id = $4, checker_name = $5, comment = $6,
              decided_at = now(), updated_at = now()
        WHERE tenant_id = $1 AND id = $2
        RETURNING id, status, checker_name, decided_at`,
      [tenantId, row.id, input.decision, session.userId, actor.actorName, input.comment?.trim() || null],
    );

    // Execute domain transition atomically within the same transaction
    if (row.action_type === "KYC_VERIFY") {
      if (input.decision === "APPROVED") {
        await client.query(
          `UPDATE banking.customers
              SET status = 'ACTIVE', kyc_status = 'VERIFIED', kyc_verified_at = now(),
                  approved_by = $3, updated_at = now()
            WHERE tenant_id = $1 AND customer_id = $2`,
          [tenantId, row.entity_id, actor.actorName],
        );
        await client.query(
          `UPDATE banking.customer_documents
              SET verification_status = 'VERIFIED', verified_by = $3, verified_at = now()
            WHERE tenant_id = $1 AND customer_id = $2 AND verification_status = 'PENDING'`,
          [tenantId, row.entity_id, actor.actorName],
        );
      } else {
        await client.query(
          `UPDATE banking.customers
              SET status = 'KYC_PENDING', kyc_status = 'REJECTED', updated_at = now()
            WHERE tenant_id = $1 AND customer_id = $2`,
          [tenantId, row.entity_id],
        );
        await client.query(
          `UPDATE banking.customer_documents
              SET verification_status = 'REJECTED', verified_by = $3, rejection_reason = $4, verified_at = now()
            WHERE tenant_id = $1 AND customer_id = $2 AND verification_status = 'PENDING'`,
          [tenantId, row.entity_id, actor.actorName, input.comment?.trim() || "Rejected during KYC review"],
        );
      }
      await writeAuditEvent(
        client,
        tenantId,
        actor,
        input.decision === "APPROVED" ? "CUSTOMER.KYC_APPROVED" : "CUSTOMER.KYC_REJECTED",
        "CUSTOMER",
        row.entity_id,
        { approvalId: row.id, comment: input.comment?.trim() || null },
      );
    } else if (row.action_type === "ACCOUNT_OPEN") {
      if (input.decision === "APPROVED") {
        const acctRes = await client.query<{
          id: string;
          customer_id: string;
          account_number: string;
          home_branch_id: string;
          opening_deposit_paise: string;
        }>(
          `SELECT id, customer_id, account_number, home_branch_id, opening_deposit_paise
             FROM public.bank_accounts
            WHERE tenant_id = $1 AND id = $2
            FOR UPDATE`,
          [tenantId, row.entity_id],
        );
        const acct = acctRes.rows[0];
        if (!acct) throw new WorkflowError(404, "ACCOUNT_NOT_FOUND", "Linked account record not found.");

        // Double-check customer KYC is still verified before activating the account!
        const custCheck = await client.query<{ status: string; kyc_status: string | null }>(
          `SELECT status, kyc_status FROM banking.customers WHERE tenant_id = $1 AND customer_id = $2 LIMIT 1`,
          [tenantId, acct.customer_id],
        );
        const cust = custCheck.rows[0];
        if (!cust || (cust.status !== "ACTIVE" && cust.kyc_status !== "VERIFIED")) {
          throw new WorkflowError(
            400,
            "KYC_APPROVAL_REQUIRED",
            "Cannot activate account until customer KYC is verified.",
          );
        }

        await client.query(
          `UPDATE public.bank_accounts
              SET status = 'ACTIVE', approved_by = $3, approved_at = now()
            WHERE tenant_id = $1 AND id = $2`,
          [tenantId, acct.id, actor.actorName],
        );

        const openingPaise = Number(acct.opening_deposit_paise ?? 0);
        if (openingPaise > 0) {
          await postOpeningDepositJournal(
            client,
            tenantId,
            acct.home_branch_id,
            acct.id,
            acct.account_number,
            openingPaise,
            actor.actorName,
          );
        }
      } else {
        await client.query(
          `UPDATE public.bank_accounts
              SET status = 'REJECTED'
            WHERE tenant_id = $1 AND id = $2`,
          [tenantId, row.entity_id],
        );
      }
      await writeAuditEvent(
        client,
        tenantId,
        actor,
        input.decision === "APPROVED" ? "ACCOUNT.OPEN_APPROVED" : "ACCOUNT.OPEN_REJECTED",
        "ACCOUNT",
        row.entity_id,
        { approvalId: row.id, comment: input.comment?.trim() || null },
      );
    }

    await writeAuditEvent(
      client,
      tenantId,
      actor,
      input.decision === "APPROVED" ? "APPROVAL.APPROVED" : "APPROVAL.REJECTED",
      row.entity_type,
      row.id,
      { actionType: row.action_type, entityId: row.entity_id, comment: input.comment?.trim() || null },
    );

    return {
      approval: {
        id: updated.rows[0].id,
        status: updated.rows[0].status,
        checkerName: updated.rows[0].checker_name,
        decidedAt: updated.rows[0].decided_at.toISOString(),
      },
    };
  });
}

export { BranchScopeError };
