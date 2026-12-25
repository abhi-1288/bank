import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { formatAccountNumber } from "@/lib/bank-engine/math";
import { withTenant } from "@/lib/db/pool";
import { badRequest, notFound, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { uuidSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

const openAccountSchema = z.object({
  productId: uuidSchema,
  branchId: uuidSchema.optional(),
});

/** Opens and links a new bank account to an existing customer without creating
 * duplicate rows in banking.users or banking.customers. */
export async function POST(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.account.create");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const parsedCustomerId = uuidSchema.safeParse(id);
  if (!parsedCustomerId.success) return badRequest("Invalid customer id.");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }

  const parsed = openAccountSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Account details are invalid.", validationErrors(parsed.error.issues));
  }

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to open account");

  try {
    const result = await withTenant(tenantId, async (client) => {
      const custRes = await client.query<{
        customer_id: string;
        customer_no: string;
        full_name: string;
        primary_branch_id: string | null;
      }>(
        `SELECT customer_id, customer_no, full_name, primary_branch_id
           FROM banking.customers
          WHERE tenant_id = $1 AND customer_id = $2
          LIMIT 1`,
        [tenantId, parsedCustomerId.data],
      );
      const customer = custRes.rows[0];
      if (!customer) return { error: "CUSTOMER_NOT_FOUND" as const };

      const productRes = await client.query<{
        id: string;
        code: string;
        product_type_code: string;
        name: string;
        status: string;
      }>(
        `SELECT id, code, product_type_code, name, status
           FROM public.banking_products
          WHERE tenant_id = $1 AND id = $2
          LIMIT 1`,
        [tenantId, parsed.data.productId],
      );
      const product = productRes.rows[0];
      if (!product || product.status !== "ACTIVE") {
        return { error: "PRODUCT_NOT_FOUND" as const };
      }

      const targetBranchId = parsed.data.branchId ?? customer.primary_branch_id;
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
      if (!branch) return { error: "BRANCH_NOT_FOUND" as const };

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

      const digitsOnly = branch.branch_code.replace(/\D/g, "");
      const branchPrefix = (digitsOnly || "001")
        .slice(-cfg.branch_prefix_digits)
        .padStart(cfg.branch_prefix_digits, "0");
      const productCode = product.product_type_code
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

      const accountNumber = formatAccountNumber({
        branchPrefix,
        productTypeCode: productCode,
        internalPrefix: cfg.internal_prefix,
        sequenceDigits: cfg.sequence_digits,
        sequence: Number(seqRes.rows[0].last_value),
      });

      const inserted = await client.query<{
        id: string;
        account_number: string;
        ifsc: string;
        status: string;
        ledger_balance_paise: string;
        opened_at: Date;
      }>(
        `INSERT INTO public.bank_accounts
           (tenant_id, customer_id, home_branch_id, opening_branch_id, servicing_branch_id,
            product_id, account_number, ifsc, currency, ledger_balance_paise, status)
         VALUES ($1,$2,$3,$3,$3,$4,$5,$6,'INR',0,'ACTIVE')
         RETURNING id, account_number, ifsc, status, ledger_balance_paise, opened_at`,
        [tenantId, customer.customer_id, branch.branch_id, product.id, accountNumber, branch.ifsc],
      );
      const acct = inserted.rows[0];

      await client.query(
        `INSERT INTO banking.audit_events
           (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json)
         VALUES ($1,'EMPLOYEE',$2,'ACCOUNT.OPENED','CUSTOMER',$3,$4::jsonb)`,
        [
          tenantId,
          auth.session.userId ?? null,
          customer.customer_no,
          JSON.stringify({
            customerId: customer.customer_id,
            accountId: acct.id,
            accountNumber: acct.account_number,
            productCode: product.code,
            productName: product.name,
            branchId: branch.branch_id,
            ifsc: branch.ifsc,
            actorName: auth.session.displayName,
          }),
        ],
      );

      return {
        account: {
          id: acct.id,
          customerId: customer.customer_id,
          customerNo: customer.customer_no,
          accountNumber: acct.account_number,
          ifsc: acct.ifsc,
          status: acct.status,
          ledgerBalancePaise: Number(acct.ledger_balance_paise ?? 0),
          productName: product.name,
          branchName: branch.name,
          openedAt: acct.opened_at.toISOString(),
        },
      };
    });

    if ("error" in result) {
      if (result.error === "CUSTOMER_NOT_FOUND") return notFound("Customer not found.");
      if (result.error === "PRODUCT_NOT_FOUND") return badRequest("Selected deposit product is not active or does not exist.");
      return badRequest("No active branch is available to open this account.");
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to open account for customer");
  }
}
