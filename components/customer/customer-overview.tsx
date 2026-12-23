"use client";

import Link from "next/link";
import { ArrowRight, CreditCard, Landmark, RefreshCw, Wallet } from "lucide-react";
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
  const { data, loading, refreshing, error, refresh } = usePortalData<CustomerOverviewPayload>("/api/v1/customer/overview");

  if (loading && !data) return <PortalLoadingSkeleton cards={4} rows={5} />;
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
        <StatCard label="Total balance" value={formatINR(data.summary.totalBalancePaise)} hint={`${data.accounts.length} account(s)`} icon={<Wallet className="size-5" />} tone="success" />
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
              <Link href="/customer/payments" className="text-xs font-semibold text-brand hover:underline">
                Transfer <ArrowRight className="inline size-3" />
              </Link>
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
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Recent activity"
            subtitle="Latest debits and credits"
            action={
              <Link href="/customer/statements" className="text-xs font-semibold text-brand hover:underline">
                Statements <ArrowRight className="inline size-3" />
              </Link>
            }
          />
          <CardBody>
            {data.recentTransactions.length === 0 ? (
              <PortalEmptyState title="No recent transactions" description="Transfers, deposits, and payments will appear here." />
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
