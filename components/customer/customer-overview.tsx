"use client";

import Link from "next/link";
import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import AccountBalanceWalletRounded from "@mui/icons-material/AccountBalanceWalletRounded";
import CreditCardRounded from "@mui/icons-material/CreditCardRounded";
import DescriptionRounded from "@mui/icons-material/DescriptionRounded";
import NotificationsActiveRounded from "@mui/icons-material/NotificationsActiveRounded";
import SavingsRounded from "@mui/icons-material/SavingsRounded";
import SecurityRounded from "@mui/icons-material/SecurityRounded";
import SwapHorizRounded from "@mui/icons-material/SwapHorizRounded";
import TrendingDownRounded from "@mui/icons-material/TrendingDownRounded";
import TrendingUpRounded from "@mui/icons-material/TrendingUpRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { BankCard, ProductIllustration } from "@/components/banking/visual-assets";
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
      {/* Modern Hero Welcome Banner */}
      <section className="hero-banking relative overflow-hidden rounded-3xl p-6 text-white shadow-lg sm:p-8">
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-200">
              {data.tenant?.displayName ?? "BANK APP"} · Internet Banking
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome back, {data.customer?.fullName.split(" ")[0] ?? "Customer"}
            </h2>
            <p className="mt-1 text-xs text-white/75">
              CIF {data.customer?.customerNo ?? "—"} · KYC {data.customer?.kycStatus ?? "—"} · Payment rails operate in Sandbox mode
            </p>
            <div className="mt-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/65">
                Total Available Balance
              </p>
              <p className="tabular mt-1 font-mono text-3xl font-bold tracking-tight sm:text-4xl">
                {formatINR(totalAvailable)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { href: "/customer/payments", label: "Transfer / UPI", Icon: SwapHorizRounded },
              { href: "/customer/statements", label: "Statements", Icon: DescriptionRounded },
              { href: "/customer/cards-services", label: "Cards & Cheque", Icon: CreditCardRounded },
              { href: "/customer/deposits-loans", label: "FD / RD / Loan", Icon: SavingsRounded },
            ].map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/10 px-4 py-3 text-center text-xs font-semibold text-white backdrop-blur-sm transition-all hover:bg-white/20"
              >
                <Icon sx={{ fontSize: 20, color: "#5eead4" }} />
                <span className="whitespace-nowrap">{label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Ledger Balance"
          value={formatINR(totalLedger)}
          tone="success"
          hint={`Available: ${formatINR(totalAvailable)}`}
          icon={<AccountBalanceWalletRounded />}
        />
        <StatCard
          label="FD / RD Holdings"
          value={formatINR(totalDeposits, true)}
          hint={`${data.deposits.length} active deposit(s)`}
          icon={<SavingsRounded />}
        />
        <StatCard
          label="Loan Outstanding"
          value={formatINR(totalLoanOutstanding, true)}
          tone={totalLoanOutstanding > 0 ? "warning" : "brand"}
          hint={`${data.loans.length} loan account(s)`}
          icon={<AccountBalanceRounded />}
        />
        <StatCard
          label="Cards & Alerts"
          value={data.cards.length}
          hint={`${unreadCount} unread notification(s)`}
          icon={<CreditCardRounded />}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title="Your accounts" subtitle="Savings, current, and linked operative accounts" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              {data.accounts.map((acc) => {
                const avail = Math.max(0, acc.ledgerBalancePaise - acc.holdBalancePaise - acc.lienBalancePaise);
                const isCurrent = /current/i.test(acc.productName);
                return (
                  <div
                    key={acc.id}
                    className="rounded-2xl border border-line bg-surface2/35 p-4 transition-colors hover:bg-surface2/60"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <ProductIllustration kind={isCurrent ? "CURRENT" : "SAVINGS"} className="size-10" />
                        <div>
                          <p className="text-xs font-semibold text-muted">{acc.productName}</p>
                          <p className="mt-0.5 font-mono text-sm font-bold text-ink">{acc.accountNumber}</p>
                        </div>
                      </div>
                      <StatusBadge status={acc.status} />
                    </div>
                    <p className="mt-4 font-mono text-xl font-bold text-ink tabular">{formatINR(avail)}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-2 text-[11px] text-muted">
                      <span className="font-mono">IFSC: {acc.ifsc}</span>
                      <span>Hold/Lien: {formatINR(acc.holdBalancePaise + acc.lienBalancePaise)}</span>
                    </div>
                  </div>
                );
              })}
              {data.accounts.length === 0 ? (
                <p className="col-span-full py-8 text-center text-sm text-muted">No accounts linked yet.</p>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Recent transactions"
              subtitle="Posted double-entry ledger entries touching your accounts"
              action={
                <Link
                  href="/customer/statements"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                >
                  View all <ArrowForwardRounded sx={{ fontSize: 14 }} />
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
                  <div key={j.id} className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-surface2/40">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                          isCredit
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "bg-slate-500/10 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {isCredit ? <TrendingDownRounded sx={{ fontSize: 18 }} /> : <TrendingUpRounded sx={{ fontSize: 18 }} />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{j.narration}</p>
                        <p className="text-xs text-muted">
                          {formatDateTime(j.postedAt)} · <span className="font-mono">{j.channel}</span>
                        </p>
                      </div>
                    </div>
                    <p
                      className={`shrink-0 font-mono text-sm font-bold tabular ${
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
            <BankCard
              bankName={data.tenant?.displayName ?? "BANK APP"}
              type={activeCard.type}
              network={activeCard.network}
              maskedNumber={activeCard.maskedNumber}
              holderName={activeCard.holderName}
              expiry={activeCard.expiry}
              status={activeCard.status}
              dailyLimitPaise={activeCard.dailyLimitPaise}
              footer={
                <Link href="/customer/cards-services" className="font-bold text-teal-200 hover:underline">
                  Manage card →
                </Link>
              }
            />
          ) : (
            <Card className="p-5">
              <div className="flex items-start gap-3">
                <ProductIllustration kind="CARD" />
                <div>
                  <p className="text-sm font-bold text-ink">Request your Debit / Virtual Card</p>
                  <p className="mt-0.5 text-xs text-muted">Apply online and manage spending limits &amp; Green PIN.</p>
                  <Link href="/customer/cards-services" className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline">
                    Open Cards <ArrowForwardRounded sx={{ fontSize: 14 }} />
                  </Link>
                </div>
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title="Upcoming commitments" subtitle="EMIs, maturities & standing instructions" />
            <CardBody className="space-y-3">
              {data.loans.slice(0, 2).map((l) => (
                <div key={l.id} className="flex items-center justify-between rounded-xl bg-surface2/55 p-3 text-xs">
                  <div>
                    <p className="font-semibold text-ink">{l.productName} EMI</p>
                    <p className="text-muted">Due {formatShortDate(l.nextDueDate)}</p>
                  </div>
                  <span className="font-mono font-bold text-ink tabular">{formatINR(l.emiPaise)}</span>
                </div>
              ))}
              {data.standingInstructions.slice(0, 2).map((si) => (
                <div key={si.id} className="flex items-center justify-between rounded-xl bg-surface2/55 p-3 text-xs">
                  <div>
                    <p className="font-semibold text-ink">{si.toLabel}</p>
                    <p className="text-muted">
                      {si.frequency} · Next {formatShortDate(si.nextRunDate)}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-ink tabular">{formatINR(si.amountPaise)}</span>
                </div>
              ))}
              {data.deposits.slice(0, 1).map((d) => (
                <div key={d.id} className="flex items-center justify-between rounded-xl bg-surface2/55 p-3 text-xs">
                  <div>
                    <p className="font-semibold text-ink">{d.type} Maturity ({d.certificateNo})</p>
                    <p className="text-muted">Matures {formatShortDate(d.maturityDate)}</p>
                  </div>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular">
                    {formatINR(d.maturityAmountPaise)}
                  </span>
                </div>
              ))}
              {data.loans.length === 0 && data.standingInstructions.length === 0 && data.deposits.length === 0 ? (
                <p className="py-3 text-center text-xs text-muted">No upcoming EMIs or maturities.</p>
              ) : null}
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
                  <div className="flex items-start gap-2.5">
                    <NotificationsActiveRounded
                      sx={{ fontSize: 16, mt: 0.25, color: n.read ? "var(--muted)" : "var(--brand)" }}
                    />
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
              <SecurityRounded sx={{ fontSize: 18, color: "var(--accent)", mt: 0.2 }} />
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
