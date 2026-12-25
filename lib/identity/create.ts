import "server-only";
import type { PoolClient } from "pg";
import { hashPassword } from "@/lib/auth/password";
import type { Session } from "@/lib/auth/session";
import { requireBranchScope } from "@/lib/banking/branch-scope";
import { hashPanForTenant, maskPan } from "@/lib/banking/documents";
import { withTenant } from "@/lib/db/pool";
import { newId } from "@/lib/utils";

export class IdentityCreateError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface EmployeeCreateInput {
  fullName: string;
  email: string;
  mobile?: string;
  employeeNo?: string;
  branchId?: string;
  department?: string;
  designation?: string;
  roleCode: string;
  password: string;
  signatureSerialNo?: string;
  joiningDate?: string;
  status?: "INVITED" | "ACTIVE";
  actorName?: string;
  tenantId?: string;
}

export interface CustomerCreateInput {
  fullName: string;
  email: string;
  mobile?: string;
  customerNo?: string;
  branchId?: string;
  customerType: "INDIVIDUAL" | "BUSINESS" | "JOINT" | "MINOR";
  password: string;
  dob?: string;
  gender?: string;
  nationality?: string;
  category?: string;
  residentialAddress?: string;
  permanentAddress?: string;
  city?: string;
  district?: string;
  state?: string;
  pinCode?: string;
  occupation?: string;
  annualIncomeRupees?: number;
  pan?: string;
  riskClass?: "LOW" | "MEDIUM" | "HIGH";
  nomineeName?: string;
  nomineeRelation?: string;
  nomineeDob?: string;
  nomineeAddress?: string;
  signatureSerialNo?: string;
  submitKycApproval?: boolean;
}

function requireTenant(session: Session): string {
  if (session.kind !== "BANKING" || !session.tenantId) {
    throw new IdentityCreateError(403, "TENANT_CONTEXT_REQUIRED", "A bank tenant session is required.");
  }
  return session.tenantId;
}

function actor(session: Session) {
  return { actorId: session.userId ?? session.sessionId, actorName: session.displayName };
}

function shortCode(prefix: string): string {
  return `${prefix}-${newId().slice(0, 8).toUpperCase()}`;
}

export async function resolveLookup(
  client: PoolClient,
  tenantId: string,
  table: "departments" | "designations",
  column: "name" | "title",
  value: string | undefined,
): Promise<string | null> {
  if (!value) return null;
  const result = await client.query<{ id: string }>(
    `SELECT ${column === "name" ? "department_id" : "designation_id"} AS id
       FROM banking.${table}
      WHERE tenant_id = $1 AND ${column} = $2 LIMIT 1`,
    [tenantId, value],
  );
  return result.rows[0]?.id ?? null;
}

export async function createEmployeeIdentity(session: Session, input: EmployeeCreateInput) {
  const tenantId = requireTenant(session);
  const branchId = input.branchId ?? session.branchId ?? undefined;
  const { actorId } = actor(session);

  const passwordHash = await hashPassword(input.password);
  return withTenant(tenantId, async (client) => {
    const role = await client.query<{ role_id: string }>(
      `SELECT role_id FROM banking.roles WHERE tenant_id = $1 AND code = $2 AND active = true LIMIT 1`,
      [tenantId, input.roleCode],
    );
    if (!role.rows[0]) {
      throw new IdentityCreateError(400, "UNKNOWN_ROLE", `Role ${input.roleCode} is not configured for this bank.`);
    }

    const employeeNo = input.employeeNo ?? shortCode("EMP");
    const signatureSerialNo = input.signatureSerialNo?.trim() || `SIG-${employeeNo}`;
    const existing = await client.query(
      `SELECT 1 FROM banking.users WHERE tenant_id = $1 AND email = $2
       UNION ALL SELECT 1 FROM banking.employees WHERE tenant_id = $1 AND employee_no = $3
       UNION ALL SELECT 1 FROM banking.employees WHERE tenant_id = $1 AND signature_serial_no = $4 LIMIT 1`,
      [tenantId, input.email, employeeNo, signatureSerialNo],
    );
    if (existing.rowCount) {
      throw new IdentityCreateError(
        409,
        "EMPLOYEE_EXISTS",
        "An employee with this email, employee number, or signature serial number already exists.",
      );
    }

    let branch: string | null = null;
    if (branchId) {
      const found = await client.query(
        `SELECT 1 FROM banking.branches WHERE tenant_id = $1 AND branch_id = $2`,
        [tenantId, branchId],
      );
      if (!found.rowCount) {
        throw new IdentityCreateError(400, "UNKNOWN_BRANCH", "The selected branch does not exist.");
      }
      branch = branchId;
    }

    const departmentId = await resolveLookup(client, tenantId, "departments", "name", input.department);
    const designationId = await resolveLookup(client, tenantId, "designations", "title", input.designation);

    const user = await client.query<{ user_id: string }>(
      `INSERT INTO banking.users (tenant_id, user_type, email, display_name, status, mobile)
       VALUES ($1,'EMPLOYEE',$2,$3,$4,$5) RETURNING user_id`,
      [tenantId, input.email, input.fullName, input.status ?? "ACTIVE", input.mobile?.trim() || null],
    );
    const userId = user.rows[0].user_id;
    await client.query(
      `INSERT INTO banking.credentials (tenant_id, user_id, password_hash)
       VALUES ($1,$2,$3)`,
      [tenantId, userId, passwordHash],
    );
    const employee = await client.query<{
      employee_id: string;
      employee_no: string;
      status: string;
      joining_date: string;
      signature_serial_no: string | null;
    }>(
      `INSERT INTO banking.employees
         (tenant_id, employee_no, user_id, branch_id, department_id, designation_id, status, signature_serial_no, joining_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9::date, CURRENT_DATE))
       RETURNING employee_id, employee_no, status, joining_date, signature_serial_no`,
      [
        tenantId,
        employeeNo,
        userId,
        branch,
        departmentId,
        designationId,
        input.status ?? "ACTIVE",
        signatureSerialNo,
        input.joiningDate ?? null,
      ],
    );
    await client.query(
      `INSERT INTO banking.user_roles (tenant_id, user_id, role_id, branch_id)
       VALUES ($1,$2,$3,$4)`,
      [tenantId, userId, role.rows[0].role_id, branch],
    );
    await client.query(
      `INSERT INTO banking.audit_events
         (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json)
       VALUES ($1,'EMPLOYEE',$2,'IDENTITY.EMPLOYEE_CREATED','EMPLOYEE',$3,$4::jsonb)`,
      [
        tenantId,
        actorId,
        employee.rows[0].employee_no,
        JSON.stringify({ roleCode: input.roleCode, branchId: branch, actorName: input.actorName }),
      ],
    );

    return {
      employee: {
        employeeId: employee.rows[0].employee_id,
        employeeNo: employee.rows[0].employee_no,
        fullName: input.fullName,
        email: input.email,
        mobile: input.mobile?.trim() || null,
        roleCode: input.roleCode,
        status: employee.rows[0].status,
        joiningDate: employee.rows[0].joining_date,
        signatureSerialNo: employee.rows[0].signature_serial_no,
      },
    };
  });
}

export async function createCustomerIdentity(session: Session, input: CustomerCreateInput) {
  const tenantId = requireTenant(session);
  const { actorId, actorName } = actor(session);
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedMobile = input.mobile?.trim() || null;
  const panClean = input.pan?.trim().toUpperCase() || null;
  const panMasked = panClean ? maskPan(panClean) : null;
  const panHash = panClean ? hashPanForTenant(tenantId, panClean) : null;
  const annualIncomePaise = Math.max(0, Math.round((input.annualIncomeRupees ?? 0) * 100));

  const passwordHash = await hashPassword(input.password);
  return withTenant(tenantId, async (client) => {
    const role = await client.query<{ role_id: string }>(
      `SELECT role_id FROM banking.roles WHERE tenant_id = $1 AND code = 'RetailCustomer' AND active = true LIMIT 1`,
      [tenantId],
    );
    if (!role.rows[0]) {
      throw new IdentityCreateError(400, "UNKNOWN_ROLE", "The RetailCustomer role is not configured for this bank.");
    }

    // Never trust client-supplied branchId for BRANCH portal staff — always use employee's assigned branch
    const scopeBranchId = await requireBranchScope(client, session);
    const branchId = scopeBranchId ?? input.branchId ?? session.branchId ?? undefined;

    let branch: string | null = null;
    if (branchId) {
      const found = await client.query<{ branch_id: string }>(
        `SELECT branch_id FROM banking.branches WHERE tenant_id = $1 AND branch_id = $2 LIMIT 1`,
        [tenantId, branchId],
      );
      if (!found.rows[0]) {
        throw new IdentityCreateError(400, "UNKNOWN_BRANCH", "The selected branch does not exist.");
      }
      branch = found.rows[0].branch_id;
    }

    const customerNo = input.customerNo?.trim() || shortCode("CUST");
    const signatureSerialNo = input.signatureSerialNo?.trim() || `SIG-${customerNo}`;

    const duplicateChecks: string[] = [];
    const existingEmail = await client.query(
      `SELECT 1 FROM banking.users WHERE tenant_id = $1 AND lower(email) = $2 LIMIT 1`,
      [tenantId, normalizedEmail],
    );
    if (existingEmail.rowCount) duplicateChecks.push("email");

    const existingCustNo = await client.query(
      `SELECT 1 FROM banking.customers WHERE tenant_id = $1 AND (customer_no = $2 OR signature_serial_no = $3) LIMIT 1`,
      [tenantId, customerNo, signatureSerialNo],
    );
    if (existingCustNo.rowCount) duplicateChecks.push("customer number or signature serial");

    if (normalizedMobile) {
      const digits = normalizedMobile.replace(/\D/g, "").slice(-10);
      if (digits.length === 10) {
        const existingMobile = await client.query(
          `SELECT 1 FROM banking.customers
            WHERE tenant_id = $1 AND right(regexp_replace(COALESCE(mobile, ''), '\\D', '', 'g'), 10) = $2
            LIMIT 1`,
          [tenantId, digits],
        );
        if (existingMobile.rowCount) duplicateChecks.push("mobile number");
      }
    }

    if (panHash) {
      const existingPan = await client.query(
        `SELECT 1 FROM banking.customers WHERE tenant_id = $1 AND pan_hash = $2 LIMIT 1`,
        [tenantId, panHash],
      );
      if (existingPan.rowCount) duplicateChecks.push("PAN");
    }

    if (duplicateChecks.length > 0) {
      throw new IdentityCreateError(
        409,
        "CUSTOMER_EXISTS",
        `A customer with the same ${duplicateChecks.join(", ")} already exists in this bank.`,
      );
    }

    const user = await client.query<{ user_id: string }>(
      `INSERT INTO banking.users (tenant_id, user_type, email, display_name, status, mobile)
       VALUES ($1,'CUSTOMER',$2,$3,'ACTIVE',$4) RETURNING user_id`,
      [tenantId, normalizedEmail, input.fullName.trim(), normalizedMobile],
    );
    const userId = user.rows[0].user_id;
    await client.query(
      `INSERT INTO banking.credentials (tenant_id, user_id, password_hash) VALUES ($1,$2,$3)`,
      [tenantId, userId, passwordHash],
    );

    const kycStatus = input.submitKycApproval === false ? "PENDING" : "SUBMITTED";
    const customer = await client.query<{
      customer_id: string;
      customer_no: string;
      status: string;
      kyc_status: string;
      signature_serial_no: string | null;
    }>(
      `INSERT INTO banking.customers
         (tenant_id, customer_no, user_id, primary_branch_id, customer_type, full_name,
          status, kyc_status, is_synthetic, email, mobile,
          dob, gender, nationality, category,
          residential_address, permanent_address, city, district, state, pin_code,
          occupation, annual_income_paise, pan_masked, pan_hash, risk_class,
          signature_serial_no, nominee_name, nominee_relation, nominee_dob, nominee_address,
          kyc_submitted_at, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,
               'KYC_PENDING',$7,false,$8,$9,
               $10::date,$11,$12,$13,
               $14,$15,$16,$17,$18,$19,
               $20,$21,$22,$23,$24,
               $25,$26,$27,$28::date,$29,
               $30::timestamptz,$31)
       RETURNING customer_id, customer_no, status, kyc_status, signature_serial_no`,
      [
        tenantId,
        customerNo,
        userId,
        branch,
        input.customerType,
        input.fullName.trim(),
        kycStatus,
        normalizedEmail,
        normalizedMobile ?? "",
        input.dob?.trim() || null,
        input.gender?.trim() || null,
        input.nationality?.trim() || "Indian",
        input.category?.trim() || "General",
        input.residentialAddress?.trim() || null,
        input.permanentAddress?.trim() || input.residentialAddress?.trim() || null,
        input.city?.trim() || null,
        input.district?.trim() || null,
        input.state?.trim() || null,
        input.pinCode?.trim() || null,
        input.occupation?.trim() || null,
        annualIncomePaise,
        panMasked,
        panHash,
        input.riskClass ?? "LOW",
        signatureSerialNo,
        input.nomineeName?.trim() || null,
        input.nomineeRelation?.trim() || null,
        input.nomineeDob?.trim() || null,
        input.nomineeAddress?.trim() || null,
        kycStatus === "SUBMITTED" ? new Date().toISOString() : null,
        actorName,
      ],
    );
    const created = customer.rows[0];

    await client.query(
      `INSERT INTO banking.user_roles (tenant_id, user_id, role_id, branch_id) VALUES ($1,$2,$3,$4)`,
      [tenantId, userId, role.rows[0].role_id, branch],
    );

    let approvalId: string | null = null;
    if (kycStatus === "SUBMITTED") {
      const apprRes = await client.query<{ id: string }>(
        `INSERT INTO public.approval_requests
           (tenant_id, branch_id, action_type, title, summary, entity_type, entity_id,
            maker_user_id, maker_name, status, payload_json)
         VALUES ($1,$2,'KYC_VERIFY',$3,$4,'CUSTOMER',$5,$6,$7,'PENDING',$8::jsonb)
         RETURNING id`,
        [
          tenantId,
          branch,
          `KYC verification: ${input.fullName.trim()}`,
          `New customer CIF ${created.customer_no} (${input.customerType}) · Signature ${signatureSerialNo}`,
          created.customer_id,
          session.userId ?? actorId,
          actorName,
          JSON.stringify({
            customerId: created.customer_id,
            customerNo: created.customer_no,
            signatureSerialNo,
            panMasked,
            branchId: branch,
          }),
        ],
      );
      approvalId = apprRes.rows[0].id;
    }

    await client.query(
      `INSERT INTO banking.audit_events
         (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json)
       VALUES ($1,'EMPLOYEE',$2,'IDENTITY.CUSTOMER_CREATED','CUSTOMER',$3,$4::jsonb)`,
      [
        tenantId,
        actorId,
        created.customer_no,
        JSON.stringify({
          customerId: created.customer_id,
          customerType: input.customerType,
          branchId: branch,
          signatureSerialNo,
          panMasked,
          kycStatus,
          approvalId,
          actorName,
        }),
      ],
    );

    return {
      customer: {
        customerId: created.customer_id,
        customerNo: created.customer_no,
        signatureSerialNo: created.signature_serial_no ?? signatureSerialNo,
        fullName: input.fullName.trim(),
        email: normalizedEmail,
        mobile: normalizedMobile,
        panMasked,
        customerType: input.customerType,
        status: created.status,
        kycStatus: created.kyc_status,
        branchId: branch,
        approvalId,
      },
    };
  });
}
