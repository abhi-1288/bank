"use client";

import Link from "next/link";
import { ArrowLeftRight, Bell, CreditCard, FileText, Landmark, ShieldCheck } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { formatDateTime, formatINR, formatShortDate } from "@/lib/format";
import type {
  BankAccount,
  BankTenant,
  CardRecord,
  CustomerRecord,
  DepositRecord,
  JournalEntry,
  LoanRecord,
  NotificationRecord,
  StandingInstructionRecord,
} from "@/lib/bank-engine/types";

interface CustomerSnapshot {
  tenant: BankTenant | null;
  customer: CustomerRecord | null;
  accounts: BankAccount[];
  journals: JournalEntry[];
  deposits: DepositRecord[];
  loans: LoanRecord[];
  cards: CardRecord[];
  standingInstructions: StandingInstructionRecord[];
  notifications: NotificationRecord[];
}

export function CustomerOverview() {
  const { data, loading, mutate } = useSandboxData<CustomerSnapshot>();
  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const totalLedger = data.accounts.reduce((s, a) => s + a.ledgerBalancePaise, 0);
  const totalAvailable = data.accounts.reduce(
    (s, a) => s + Math.max(0, a.ledgerBalancePaise - a.holdBalancePaise - a.lienBalancePaise),
    0,
  );
  const totalDeposits = data.deposits.reduce((s, d) => s + d.principalOrInstallmentPaise, 0);
  const totalLoanOutstanding = data.loans.reduce((s, l) => s + l.outstandingPaise, 0);
  const unreadCount = data.notifications.filter((n) => !n.read).length;
  const activeCard = data.cards.find((c) => c.status === "ACTIVE") ?? data.cards[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            {data.tenant?.displayName ?? "Synthetic Bank"} · Internet Banking
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink">
            Welcome back, {data.customer?.fullName.split(" ")[0] ?? "Customer"}
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            CIF {data.customer?.customerNo} · KYC {data.customer?.kycStatus} · All payment rails operate in Sandbox mode
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/customer/payments" className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand px-3.5 text-xs font-semibold text-white transition-colors hover:bg-brand-hover">
            <ArrowLeftRight className="size-3.5" /> Transfer / UPI
          </Link>
          <Link href="/customer/statements" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-surface2">
            <FileText className="size-3.5" /> Statements
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Available Balance"
          value={formatINR(totalAvailable)}
          tone="success"
          hint={`Ledger: ${formatINR(totalLedger)}`}
        />
        <StatCard
          label="FD / RD Holdings"
          value={formatINR(totalDeposits, true)}
          hint={`${data.deposits.length} active deposit(s)`}
          icon={<Landmark className="size-4" />}
        />
        <StatCard
          label="Loan Outstanding"
          value={formatINR(totalLoanOutstanding, true)}
          tone={totalLoanOutstanding > 0 ? "warning" : "brand"}
          hint={`${data.loans.length} loan account(s)`}
        />
        <StatCard
          label="Cards & Alerts"
          value={data.cards.length}
          hint={`${unreadCount} unread notification(s)`}
          icon={<CreditCard className="size-4" />}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title="Your accounts" subtitle="Savings, current, and linked operative accounts" />
            <div className="grid gap-3 p-5 sm:grid-cols-2">
              {data.accounts.map((acc) => {
                const avail = Math.max(0, acc.ledgerBalancePaise - acc.holdBalancePaise - acc.lienBalancePaise);
                return (
                  <div key={acc.id} className="rounded-xl border border-line bg-surface2/40 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-muted">{acc.productName}</p>
                        <p className="mt-0.5 font-mono text-sm font-bold text-ink">{acc.accountNumber}</p>
                      </div>
                      <StatusBadge status={acc.status} />
                    </div>
                    <p className="mt-4 font-mono text-xl font-bold text-ink tabular">{formatINR(avail)}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                      <span className="font-mono">IFSC: {acc.ifsc}</span>
                      <span>
                        Hold/Lien: {formatINR(acc.holdBalancePaise + acc.lienBalancePaise)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Recent transactions"
              subtitle="Posted double-entry ledger entries touching your accounts"
              action={
                <Link href="/customer/statements" className="text-xs font-semibold text-brand hover:underline">
                  View all
                </Link>
              }
            />
            <div className="divide-y divide-line">
              {data.journals.slice(0, 6).map((j) => {
                const myNumbers = new Set(data.accounts.map((a) => a.accountNumber));
                const myLine = j.lines.find((l) => l.accountNumber && myNumbers.has(l.accountNumber));
                const isCredit = (myLine?.creditPaise ?? 0) > 0;
                const amount = isCredit ? myLine?.creditPaise ?? 0 : myLine?.debitPaise ?? 0;
                return (
                  <div key={j.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{j.narration}</p>
                      <p className="text-xs text-muted">
                        {formatDateTime(j.postedAt)} · <span className="font-mono">{j.channel}</span>
                      </p>
                    </div>
                    <p
                      className={`shrink-0 font-mono text-sm font-semibold tabular ${
                        isCredit ? "text-emerald-600 dark:text-emerald-400" : "text-ink"
                      }`}
                    >
                      {isCredit ? "+" : "−"}
                      {formatINR(amount)}
                    </p>
                  </div>
                );
              })}
              {data.journals.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-muted">No transactions posted yet.</p>
              ) : null}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          {activeCard ? (
            <div className="rounded-2xl bg-gradient-to-br from-[#0f3d6e] via-[#134c88] to-[#0b2545] p-5 text-white shadow-sm">
              <div className="flex items-center justify-between text-xs opacity-80">
                <span>{activeCard.type} CARD</span>
                <span className="font-semibold">{activeCard.network}</span>
              </div>
              <p className="mt-6 font-mono text-lg tracking-widest">{activeCard.maskedNumber}</p>
              <div className="mt-5 flex items-end justify-between text-xs">
                <div>
                  <p className="opacity-70">CARD HOLDER</p>
                  <p className="font-semibold uppercase">{activeCard.holderName}</p>
                </div>
                <div className="text-right">
                  <p className="opacity-70">VALID THRU</p>
                  <p className="font-mono font-semibold">{activeCard.expiry}</p>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-[11px]">
                <span>Limit: {formatINR(activeCard.dailyLimitPaise)}/day</span>
                <Link href="/customer/cards-services" className="font-semibold underline">
                  Manage
                </Link>
              </div>
            </div>
          ) : null}

          <Card>
            <CardHeader title="Upcoming commitments" subtitle="EMIs, maturities & standing instructions" />
            <CardBody className="space-y-3">
              {data.loans.slice(0, 2).map((l) => (
                <div key={l.id} className="flex items-center justify-between rounded-lg bg-surface2/50 p-3 text-xs">
                  <div>
                    <p className="font-semibold text-ink">{l.productName} EMI</p>
                    <p className="text-muted">Due {formatShortDate(l.nextDueDate)}</p>
                  </div>
                  <span className="font-mono font-semibold text-ink tabular">{formatINR(l.emiPaise)}</span>
                </div>
              ))}
              {data.standingInstructions.slice(0, 2).map((si) => (
                <div key={si.id} className="flex items-center justify-between rounded-lg bg-surface2/50 p-3 text-xs">
                  <div>
                    <p className="font-semibold text-ink">{si.toLabel}</p>
                    <p className="text-muted">
                      {si.frequency} · Next {formatShortDate(si.nextRunDate)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-ink tabular">{formatINR(si.amountPaise)}</span>
                </div>
              ))}
              {data.deposits.slice(0, 1).map((d) => (
                <div key={d.id} className="flex items-center justify-between rounded-lg bg-surface2/50 p-3 text-xs">
                  <div>
                    <p className="font-semibold text-ink">{d.type} Maturity ({d.certificateNo})</p>
                    <p className="text-muted">Matures {formatShortDate(d.maturityDate)}</p>
                  </div>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular">
                    {formatINR(d.maturityAmountPaise)}
                  </span>
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Notifications"
              subtitle="In-app & Sandbox SMS/Email log"
              action={
                unreadCount > 0 ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => mutate("notifications.markRead", {}, "Notifications marked read")}
                  >
                    Mark read
                  </Button>
                ) : null
              }
            />
            <div className="divide-y divide-line">
              {data.notifications.slice(0, 4).map((n) => (
                <div key={n.id} className="px-5 py-3">
                  <div className="flex items-start gap-2">
                    <Bell className={`mt-0.5 size-3.5 shrink-0 ${n.read ? "text-muted" : "text-brand"}`} />
                    <div className="min-w-0">
                      <p className={`text-xs ${n.read ? "font-medium text-muted" : "font-semibold text-ink"}`}>{n.title}</p>
                      <p className="mt-0.5 text-[11px] text-muted">{n.body}</p>
                    </div>
                  </div>
                </div>
              ))}
              {data.notifications.length === 0 ? (
                <p className="px-5 py-6 text-center text-xs text-muted">No notifications right now.</p>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardBody className="flex items-start gap-3 text-xs text-muted">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" />
              <p>
                Sandbox notice: UPI, NEFT, RTGS, IMPS, FASTag, and SMS/Email notifications are simulated adapters with no live NPCI or RBI connectivity.
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
