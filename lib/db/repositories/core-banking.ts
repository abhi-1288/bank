import "server-only";
import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { isDbUnavailableError, query, withTenant } from "@/lib/db/pool";
import { assertBalancedJournal, formatAccountNumber } from "@/lib/bank-engine/math";

export interface DbStatus {
  postgresConnected: boolean;
  mode: "postgresql" | "unavailable";
  detail: string;
}

export async function checkPostgresStatus(): Promise<DbStatus> {
  if (!process.env.DATABASE_URL) {
    return {
      postgresConnected: false,
      mode: "unavailable",
      detail: "DATABASE_URL is not configured in this environment.",
    };
  }
  try {
    await query("SELECT 1");
    return {
      postgresConnected: true,
      mode: "postgresql",
      detail: "Connected to PostgreSQL.",
    };
  } catch (err) {
    if (isDbUnavailableError(err)) {
      return {
        postgresConnected: false,
        mode: "unavailable",
        detail: "Configured PostgreSQL host is unreachable.",
      };
    }
    return {
      postgresConnected: false,
      mode: "unavailable",
      detail: "PostgreSQL connection check failed.",
    };
  }
}

export interface PgJournalLineInput {
  ledgerAccountCode: string;
  accountNumber?: string;
  debitPaise: number;
  creditPaise: number;
}

/**
 * Concurrency-safe, idempotent double-entry journal posting in PostgreSQL.
 * Uses RLS tenant context (app.tenant_id) and row-level FOR UPDATE locks on bank_accounts.
 */
export async function pgPostDoubleEntryJournal(params: {
  tenantId: string;
  branchId: string;
  idempotencyKey: string;
  channel: string;
  narration: string;
  postedBy: string;
  lines: PgJournalLineInput[];
  client?: PoolClient;
}): Promise<{ journalId: string; reference: string; duplicate: boolean }> {
  assertBalancedJournal(params.lines);

  const post = async (client: PoolClient) => {
    const existing = await client.query<{ id: string; reference: string }>(
      `SELECT id, reference FROM journal_entries WHERE tenant_id = $1 AND idempotency_key = $2`,
      [params.tenantId, params.idempotencyKey],
    );
    if (existing.rowCount && existing.rows[0]) {
      return { journalId: existing.rows[0].id, reference: existing.rows[0].reference, duplicate: true };
    }

    // Lock touched operative accounts in deterministic order to avoid deadlocks
    const touchedAccountNumbers = Array.from(
      new Set(params.lines.map((l) => l.accountNumber).filter((n): n is string => Boolean(n))),
    ).sort();

    for (const accNo of touchedAccountNumbers) {
      const accRes = await client.query<{
        ledger_balance_paise: string;
        hold_balance_paise: string;
        lien_balance_paise: string;
        freeze_mode: string;
      }>(
        `SELECT ledger_balance_paise, hold_balance_paise, lien_balance_paise, freeze_mode
         FROM bank_accounts
         WHERE tenant_id = $1 AND account_number = $2
         FOR UPDATE`,
        [params.tenantId, accNo],
      );
      const row = accRes.rows[0];
      if (!row) throw new Error(`Account ${accNo} not found.`);

      const netDebit = params.lines
        .filter((l) => l.accountNumber === accNo)
        .reduce((sum, l) => sum + BigInt(l.debitPaise) - BigInt(l.creditPaise), BigInt(0));

      if (netDebit > BigInt(0)) {
        if (row.freeze_mode === "DEBIT_FREEZE" || row.freeze_mode === "FULL_FREEZE") {
          throw new Error(`Account ${accNo} is under ${row.freeze_mode}.`);
        }
        const available =
          BigInt(row.ledger_balance_paise) - BigInt(row.hold_balance_paise) - BigInt(row.lien_balance_paise);
        if (netDebit > available) {
          throw new Error(`Insufficient available balance in account ${accNo}.`);
        }
      } else if (netDebit < BigInt(0) && (row.freeze_mode === "CREDIT_FREEZE" || row.freeze_mode === "FULL_FREEZE")) {
        throw new Error(`Account ${accNo} is under ${row.freeze_mode}.`);
      }

      await client.query(
        `UPDATE bank_accounts
         SET ledger_balance_paise = ledger_balance_paise - $3
         WHERE tenant_id = $1 AND account_number = $2`,
        [params.tenantId, accNo, netDebit.toString()],
      );
    }

    const reference = `TXN-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;
    const journalRes = await client.query<{ id: string }>(
      `INSERT INTO journal_entries (tenant_id, branch_id, reference, idempotency_key, channel, narration, posted_by, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'POSTED')
       RETURNING id`,
      [
        params.tenantId,
        params.branchId,
        reference,
        params.idempotencyKey,
        params.channel,
        params.narration,
        params.postedBy,
      ],
    );
    const journalId = journalRes.rows[0].id;

    for (const line of params.lines) {
      await client.query(
        `INSERT INTO journal_lines (tenant_id, journal_id, ledger_account_code, account_number, debit_paise, credit_paise)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          params.tenantId,
          journalId,
          line.ledgerAccountCode,
          line.accountNumber ?? null,
          BigInt(line.debitPaise).toString(),
          BigInt(line.creditPaise).toString(),
        ],
      );
      await client.query(
        `UPDATE ledger_accounts
         SET balance_paise = balance_paise + $3 - $4
         WHERE tenant_id = $1 AND code = $2`,
        [params.tenantId, line.ledgerAccountCode, BigInt(line.debitPaise).toString(), BigInt(line.creditPaise).toString()],
      );
    }

    return { journalId, reference, duplicate: false };
  };
  return params.client ? post(params.client) : withTenant(params.tenantId, post);
}

/**
 * Concurrency-safe account number allocation using atomic UPSERT ... RETURNING in PostgreSQL.
 */
export async function pgNextAccountNumber(params: {
  tenantId: string;
  branchPrefix: string;
  productTypeCode: string;
  productCodeDigits: number;
  internalPrefix: string;
  sequenceDigits: number;
}): Promise<string> {
  return withTenant(params.tenantId, async (client) => {
    const res = await client.query<{ last_value: string }>(
      `INSERT INTO account_sequences (tenant_id, branch_prefix, product_code, last_value)
       VALUES ($1, $2, $3, 1)
       ON CONFLICT (tenant_id, branch_prefix, product_code)
       DO UPDATE SET last_value = account_sequences.last_value + 1
       RETURNING last_value`,
      [params.tenantId, params.branchPrefix, params.productTypeCode],
    );
    return formatAccountNumber({
      branchPrefix: params.branchPrefix,
      productTypeCode: params.productTypeCode.padStart(params.productCodeDigits, "0"),
      internalPrefix: params.internalPrefix,
      sequenceDigits: params.sequenceDigits,
      sequence: Number(res.rows[0].last_value),
    });
  });
}
