"use client";

import { useState, type FormEvent } from "react";
import { Banknote, RefreshCw } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
<<<<<<< HEAD
import { formatDateTime, formatINR } from "@/lib/format";
import { useBranchCashData } from "@/components/banking/use-branch-data";
import type { BankAccount, BranchRecord, CashTillRecord, JournalEntry } from "@/lib/bank-engine/types";
=======
import { Alert } from "@/components/ui/feedback";
import { formatDateTime, formatINR } from "@/lib/format";
import { rupeesToPaise } from "@/lib/bank-engine/math";
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6

interface CashPayload {
  branchId: string | null;
  tills: Array<{
    id: string;
    tellerName: string;
    openingBalancePaise: number;
    receiptsPaise: number;
    paymentsPaise: number;
    closingBalancePaise: number;
    status: string;
    updatedAt: string;
  }>;
  accounts: Array<{
    id: string;
    accountNumber: string;
    balancePaise: number;
    status: string;
    customerName: string;
  }>;
  recentCashJournals: Array<{
    id: string;
    reference: string;
    narration: string;
    postedBy: string;
    status: string;
    amountPaise: number;
    postedAt: string;
  }>;
}

export function BranchCashConsole() {
<<<<<<< HEAD
  const { data, loading, refresh } = useBranchCashData();

  // Mutate function for cash operations (branch-cash-console mutations)
  const mutate = async (action: string, variables: any, metadata?: string) => {
    // TODO: implement proper API mutation when endpoints are ready
    // For now, refresh data and return success
    void refresh();
    return { ok: true };
  };

=======
  const { data, loading, refreshing, error, refresh, mutate } = usePortalData<CashPayload>("/api/v1/branch/cash");
  const [action, setAction] = useState<"DEPOSIT" | "WITHDRAWAL">("DEPOSIT");
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
  const [accountNumber, setAccountNumber] = useState("");
  const [amountRupees, setAmountRupees] = useState("");
  const [narration, setNarration] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    let amountPaise = 0;
    try {
      amountPaise = rupeesToPaise(amountRupees);
      if (amountPaise <= 0) throw new Error("Amount must be greater than zero.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Invalid amount.");
      return;
    }

    setSaving(true);
    const idempotencyKey = `CASH-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const result = await mutate(
      "/api/v1/branch/cash",
      {
        method: "POST",
        body: {
          action,
          accountNumber: accountNumber.trim(),
          amountPaise,
          narration: narration.trim() || `Branch cash ${action.toLowerCase()}`,
          idempotencyKey,
        },
      },
      action === "DEPOSIT" ? "Cash deposit posted" : "Cash withdrawal posted",
    );
    setSaving(false);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setAmountRupees("");
    setNarration("");
  };

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={6} />;
  if (error || !data) {
    return (
      <PortalErrorState
        error={error ?? { message: "No response received.", status: 500, code: "EMPTY_RESPONSE", kind: "error" }}
        onRetry={() => void refresh()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Counter cash transaction"
          subtitle="Atomic double-entry posting with idempotency protection"
          action={
            <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
            </Button>
          }
        />
        <CardBody>
          <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-3 md:grid-cols-5">
            <select
              value={action}
              onChange={(e) => setAction(e.target.value as "DEPOSIT" | "WITHDRAWAL")}
              className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-brand"
            >
              <option value="DEPOSIT">Cash Deposit</option>
              <option value="WITHDRAWAL">Cash Withdrawal</option>
            </select>
            <input
              required
              list="branch-accounts-list"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="Account number"
              className="h-9 rounded-lg border border-line bg-surface px-3 font-mono text-xs text-ink outline-none focus:border-brand"
            />
            <datalist id="branch-accounts-list">
              {data.accounts.map((a) => (
                <option key={a.id} value={a.accountNumber}>{`${a.customerName} (${formatINR(a.balancePaise)})`}</option>
              ))}
            </datalist>
            <input
              required
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              placeholder="Amount (INR)"
              className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-brand"
            />
            <input
              value={narration}
              onChange={(e) => setNarration(e.target.value)}
              placeholder="Narration (optional)"
              className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-brand"
            />
            <Button type="submit" disabled={saving}>
              <Banknote className="size-3.5" /> {saving ? "Posting…" : "Post entry"}
            </Button>
          </form>
          {formError ? (
            <div className="mt-3">
              <Alert tone="danger" title="Transaction rejected">
                <pre className="whitespace-pre-wrap font-mono text-xs">{formError}</pre>
              </Alert>
            </div>
          ) : null}
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Cash drawers" subtitle="Opening, receipts, payments, and closing balances" />
          <CardBody>
            {data.tills.length === 0 ? (
              <PortalEmptyState title="No cash tills found" description="Open a teller cash drawer in PostgreSQL to reconcile cash." />
            ) : (
              <div className="space-y-2.5">
                {data.tills.map((t) => (
                  <div key={t.id} className="rounded-xl border border-line p-3.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-ink">{t.tellerName}</p>
                      <StatusBadge status={t.status} />
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-muted sm:grid-cols-4">
                      <div>Open: <span className="font-semibold text-ink">{formatINR(t.openingBalancePaise)}</span></div>
                      <div>In: <span className="font-semibold text-emerald-700 dark:text-emerald-300">{formatINR(t.receiptsPaise)}</span></div>
                      <div>Out: <span className="font-semibold text-rose-700 dark:text-rose-300">{formatINR(t.paymentsPaise)}</span></div>
                      <div>Close: <span className="font-semibold text-ink">{formatINR(t.closingBalancePaise)}</span></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Recent cash journals" subtitle="Latest posted teller entries" />
          <CardBody>
            {data.recentCashJournals.length === 0 ? (
              <PortalEmptyState title="No cash journals" description="Posted cash deposits and withdrawals will appear here." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                      <th className="py-2 pr-2">Ref</th>
                      <th className="py-2 pr-2">Narration</th>
                      <th className="py-2 pr-2 text-right">Amount</th>
                      <th className="py-2 text-right">Posted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {data.recentCashJournals.map((j) => (
                      <tr key={j.id}>
                        <td className="py-2.5 pr-2 font-mono font-semibold text-ink">{j.reference}</td>
                        <td className="py-2.5 pr-2 text-muted">{j.narration}</td>
                        <td className="tabular py-2.5 pr-2 text-right font-semibold text-ink">{formatINR(j.amountPaise)}</td>
                        <td className="py-2.5 text-right text-[11px] text-muted">{formatDateTime(j.postedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
