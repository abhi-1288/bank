"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CreditCard, Landmark, Plus, RefreshCw, Wallet } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatINR } from "@/lib/format";

interface CustomerOverviewPayload {
  customer: {
    id: string;
    customerNo: string;
    fullName: string;
    status: string;
    email: string | null;
    mobile: string | null;
    branchName: string | null;
    branchIfsc: string | null;
  } | null;
  summary: {
    totalBalancePaise: number;
    totalDepositsPaise: number;
    totalLoanOutstandingPaise: number;
    activeCards: number;
  };
  accounts: Array<{
    id: string;
    accountNumber: string;
    ifsc: string;
    productName: string;
    ledgerBalancePaise: number;
    availableBalancePaise: number;
    status: string;
  }>;
  deposits: Array<{
    id: string;
    type: string;
    certificateNo: string;
    amountPaise: number;
    maturityAmountPaise: number;
    maturityDate: string;
    status: string;
  }>;
  recentTransactions: Array<{
    id: string;
    reference: string;
    channel: string;
    narration: string;
    accountNumber: string;
    debitPaise: number;
    creditPaise: number;
    postedAt: string;
  }>;
}

export function CustomerOverview() {
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const overviewUrl = selectedAccountId
    ? `/api/v1/customer/overview?accountId=${encodeURIComponent(selectedAccountId)}`
    : "/api/v1/customer/overview";
  const { data, loading, refreshing, error, refresh } = usePortalData<CustomerOverviewPayload>(overviewUrl);

  if (loading && !data) return <PortalLoadingSkeleton cards={4} rows={5} />;
  if (error || !data) {
    return (
      <PortalErrorState
        error={error ?? { message: "No response received.", status: 500, code: "EMPTY_RESPONSE", kind: "error" }}
        onRetry={() => void refresh()}
      />
    );
  }

  const accountSummary = [
    `${data.accounts.length} bank account${data.accounts.length === 1 ? "" : "s"}`,
    `${data.deposits.length} FD/RD deposit${data.deposits.length === 1 ? "" : "s"}`,
  ].join(" · ");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-ink">
            {data.customer ? `Welcome, ${data.customer.fullName}` : "Customer profile not linked"}
          </p>
          <p className="text-xs text-muted">
            {data.customer
              ? `CIF ${data.customer.customerNo} · ${data.customer.branchName ?? "Home Branch"}${data.customer.branchIfsc ? ` (${data.customer.branchIfsc})` : ""}`
              : "Contact your branch to complete customer onboarding."}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
          <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total balance" value={formatINR(data.summary.totalBalancePaise)} hint={accountSummary} icon={<Wallet className="size-5" />} tone="success" />
        <StatCard label="FD / RD deposits" value={formatINR(data.summary.totalDepositsPaise)} icon={<Landmark className="size-5" />} />
        <StatCard label="Loan outstanding" value={formatINR(data.summary.totalLoanOutstandingPaise)} icon={<Landmark className="size-5" />} tone={data.summary.totalLoanOutstandingPaise > 0 ? "warning" : "brand"} />
        <StatCard label="Active cards" value={data.summary.activeCards} icon={<CreditCard className="size-5" />} />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Your accounts"
            subtitle="Live operative balances"
            action={
              <div className="flex items-center gap-3">
                <Link href="/customer/accounts/open" className="text-xs font-semibold text-brand hover:underline">
                  <Plus className="mr-1 inline size-3.5" /> Open account
                </Link>
                <Link href="/customer/payments" className="text-xs font-semibold text-brand hover:underline">
                  Transfer <ArrowRight className="inline size-3" />
                </Link>
              </div>
            }
          />
          <CardBody>
            {data.accounts.length === 0 ? (
              <PortalEmptyState title="No bank accounts linked" description="Your active savings and current accounts will appear here." />
            ) : (
              <div className="space-y-3">
                {data.accounts.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface2/30 p-3.5">
                    <div>
                      <p className="text-xs font-semibold text-ink">{a.productName}</p>
                      <p className="font-mono text-[11px] text-muted">{a.accountNumber} · {a.ifsc}</p>
                    </div>
                    <div className="text-right">
                      <p className="tabular text-sm font-bold text-ink">{formatINR(a.availableBalancePaise)}</p>
                      <StatusBadge status={a.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {data.deposits.length > 0 ? (
              <div className={data.accounts.length > 0 ? "mt-5 border-t border-line/70 pt-4" : ""}>
                <p className="mb-3 text-xs font-semibold text-muted">FD / RD deposits</p>
                <div className="space-y-3">
                  {data.deposits.map((deposit) => (
                    <div key={deposit.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface2/30 p-3.5">
                      <div>
                        <p className="text-xs font-semibold text-ink">{deposit.type} · {deposit.certificateNo}</p>
                        <p className="text-[11px] text-muted">
                          {deposit.type === "RD" ? "Monthly installment" : "Principal"} {formatINR(deposit.amountPaise)} · Matures {deposit.maturityDate}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="tabular text-sm font-bold text-ink">{formatINR(deposit.maturityAmountPaise)}</p>
                        <p className="text-[10px] text-muted">Maturity value</p>
                        <StatusBadge status={deposit.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Recent activity"
            subtitle={selectedAccountId ? "Latest debits and credits for the selected account" : "Latest debits and credits across your accounts"}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter recent activity by account"
                  value={selectedAccountId}
                  onChange={(event) => setSelectedAccountId(event.target.value)}
                  className="h-9 max-w-[240px] rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
                >
                  <option value="">All accounts</option>
                  {data.accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.productName} · {account.accountNumber}
                    </option>
                  ))}
                </select>
                <Link href="/customer/statements" className="text-xs font-semibold text-brand hover:underline">
                  Statements <ArrowRight className="inline size-3" />
                </Link>
              </div>
            }
          />
          <CardBody>
            {data.recentTransactions.length === 0 ? (
              <PortalEmptyState
                title="No recent transactions"
                description={
                  selectedAccountId
                    ? "No recent activity is available for this account."
                    : "Transfers, deposits, and payments will appear here."
                }
              />
            ) : (
              <ul className="space-y-2.5">
                {data.recentTransactions.map((t) => {
                  const isCredit = t.creditPaise > 0;
                  return (
                    <li key={`${t.id}-${t.accountNumber}`} className="flex items-center justify-between gap-3 border-b border-line/60 pb-2.5 last:border-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">{t.narration}</p>
                        <p className="text-[11px] text-muted">{t.channel} · {formatDateTime(t.postedAt)}</p>
                      </div>
                      <span className={`tabular shrink-0 text-xs font-bold ${isCredit ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>
                        {isCredit ? `+${formatINR(t.creditPaise)}` : `-${formatINR(t.debitPaise)}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
