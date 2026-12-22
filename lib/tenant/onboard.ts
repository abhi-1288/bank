import "server-only";
import { hashPassword } from "@/lib/auth/password";
import { getPool } from "@/lib/db/pool";
import { seedTenantRbacWithClient } from "@/lib/tenant/provision";

export interface BankOnboardingInput {
  platformUserId: string;
  ownerName: string;
  ownerEmail: string;
  bankName: string;
  legalName?: string;
  bankCode: string;
  bankSecretCode: string;
  contactPhone: string;
  contactEmail?: string;
  city: string;
  state: string;
  address: string;
  pinCode: string;
  brandColor?: string;
  logoText?: string;
  firstBranch: { name: string; branchCode: string; ifsc: string; city: string };
  accountTypes: Array<{ code: string; productTypeCode: string; name: string; category: string; interestRatePercent: number; minBalanceRupees: number }>;
  numberingFormat: { branchPrefixDigits: number; productCodeDigits: number; internalPrefix: string; sequenceDigits: number };
}

export class BankOnboardingError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
  }
}

/** Creates all first-bank records atomically so a failed setup leaves no partial bank. */
export async function onboardBank(input: BankOnboardingInput) {
  const bankSecretHash = await hashPassword(input.bankSecretCode);
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const duplicate = await client.query("SELECT 1 FROM platform.tenants WHERE tenant_code = $1", [input.bankCode]);
    if (duplicate.rowCount) throw new BankOnboardingError(409, "BANK_CODE_EXISTS", "This bank code is already in use.");
    const credential = await client.query<{ password_hash: string }>(`SELECT password_hash FROM platform.platform_credentials WHERE platform_user_id = $1`, [input.platformUserId]);
    if (!credential.rows[0]) throw new BankOnboardingError(409, "OWNER_CREDENTIALS_MISSING", "The owner account has no login credentials.");
    const tenant = await client.query<{ tenant_id: string; tenant_code: string; display_name: string }>(
      `INSERT INTO platform.tenants (tenant_code, legal_name, display_name, status, branding_json)
       VALUES ($1,$2,$3,'ACTIVE',$4::jsonb) RETURNING tenant_id, tenant_code, display_name`,
      [input.bankCode, input.legalName || input.bankName, input.bankName, JSON.stringify({ brandColor: input.brandColor, logoText: input.logoText })],
    );
    const bank = tenant.rows[0];
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [bank.tenant_id]);
    await seedTenantRbacWithClient(client, bank.tenant_id);
    await client.query(
      `INSERT INTO platform.tenant_configs (tenant_id, config_key, config_value_json)
       VALUES ($1,'bank.onboarding',$2::jsonb), ($1,'bank.login_secret',$3::jsonb), ($1,'owner.platform_user_id',$4::jsonb)`,
      [bank.tenant_id, JSON.stringify({ contactPhone: input.contactPhone, contactEmail: input.contactEmail || input.ownerEmail, address: input.address, city: input.city, state: input.state, pinCode: input.pinCode }), JSON.stringify({ hash: bankSecretHash }), JSON.stringify({ platformUserId: input.platformUserId })],
    );
    const branch = await client.query<{ branch_id: string; ifsc: string }>(
      `INSERT INTO banking.branches (tenant_id, branch_code, ifsc, name, city, status)
       VALUES ($1,$2,$3,$4,$5,'ACTIVE') RETURNING branch_id, ifsc`,
      [bank.tenant_id, input.firstBranch.branchCode, input.firstBranch.ifsc, input.firstBranch.name, input.firstBranch.city],
    );
    const firstBranch = branch.rows[0];
    const user = await client.query<{ user_id: string }>(`INSERT INTO banking.users (tenant_id, user_type, email, display_name, status) VALUES ($1,'EMPLOYEE',$2,$3,'ACTIVE') RETURNING user_id`, [bank.tenant_id, input.ownerEmail, input.ownerName]);
    const owner = user.rows[0];
    await client.query(`INSERT INTO banking.credentials (tenant_id, user_id, password_hash) VALUES ($1,$2,$3)`, [bank.tenant_id, owner.user_id, credential.rows[0].password_hash]);
    const role = await client.query<{ role_id: string }>(`SELECT role_id FROM banking.roles WHERE tenant_id = $1 AND code = 'BankAdministrator'`, [bank.tenant_id]);
    await client.query(`INSERT INTO banking.user_roles (tenant_id, user_id, role_id, branch_id) VALUES ($1,$2,$3,$4)`, [bank.tenant_id, owner.user_id, role.rows[0].role_id, firstBranch.branch_id]);
    await client.query(`INSERT INTO banking.employees (tenant_id, employee_no, user_id, branch_id, status, signature_serial_no) VALUES ($1,$2,$3,$4,'ACTIVE',$5)`, [bank.tenant_id, `ADMIN-${input.bankCode}`, owner.user_id, firstBranch.branch_id, `OWNER-${input.bankCode}`]);
    await client.query(`INSERT INTO account_number_configs (tenant_id, branch_prefix_digits, product_code_digits, internal_prefix, sequence_digits, updated_by) VALUES ($1,$2,$3,$4,$5,$6)`, [bank.tenant_id, input.numberingFormat.branchPrefixDigits, input.numberingFormat.productCodeDigits, input.numberingFormat.internalPrefix, input.numberingFormat.sequenceDigits, input.ownerName]);
    for (const product of input.accountTypes) {
      await client.query(`INSERT INTO banking_products (tenant_id, code, product_type_code, name, category, interest_rate_bps, min_balance_paise) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [bank.tenant_id, product.code, product.productTypeCode, product.name, product.category, Math.round(product.interestRatePercent * 100), Math.round(product.minBalanceRupees * 100)]);
    }
    await client.query(`INSERT INTO banking.audit_events (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json) VALUES ($1,'EMPLOYEE',$2,'BANK.ONBOARDED','TENANT',$4,$3::jsonb)`, [bank.tenant_id, owner.user_id, JSON.stringify({ bankCode: bank.tenant_code, branchId: firstBranch.branch_id }), bank.tenant_id]);
    await client.query("COMMIT");
    return { bank: { id: bank.tenant_id, code: bank.tenant_code, displayName: bank.display_name }, branch: { id: firstBranch.branch_id, ifsc: firstBranch.ifsc }, owner: { userId: owner.user_id } };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
