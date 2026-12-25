"use client";

import { useState, type FormEvent } from "react";
import { Landmark, RefreshCw } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { formatINR } from "@/lib/format";
import { rupeesToPaise } from "@/lib/bank-engine/math";

interface DepositsLoansPayload {
  accounts: Array<{ id: string; accountNumber: string; balancePaise: number }>;
  deposits: Array<{
    id: string;
    type: string;
    certificateNo: string;
    amountPaise: number;
    tenureMonths: number;
    interestRateBps: number;
    maturityDate: string;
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
    tenureMonths: number;
    emiPaise: number;
    status: string;
  }>;
}

export function CustomerDepositsLoansConsole() {
  const { data, loading, refreshing, error, refresh, mutate } = usePortalData<DepositsLoansPayload>(
    "/api/v1/customer/deposits-loans",
  );
  const [depType, setDepType] = useState<"FD" | "RD">("FD");
  const [depAmount, setDepAmount] = useState("25000");
  const [depTenure, setDepTenure] = useState("12");
  const [loanProduct, setLoanProduct] = useState("Personal Loan");
  const [loanAmount, setLoanAmount] = useState("200000");
  const [loanTenure, setLoanTenure] = useState("24");

  const handleOpenDeposit = async (e: FormEvent) => {
    e.preventDefault();
    const accountId = data?.accounts[0]?.id;
    if (!accountId) return;
    let amountPaise = 0;
    try {
      amountPaise = rupeesToPaise(depAmount);
    } catch {
      return;
    }
    await mutate(
      "/api/v1/customer/deposits-loans",
      {
        method: "POST",
        body: { action: "OPEN_DEPOSIT", accountId, type: depType, amountPaise, tenureMonths: Number(depTenure) },
      },
      `${depType} deposit booked`,
    );
  };

  const handleApplyLoan = async (e: FormEvent) => {
    e.preventDefault();
    const linkedAccountId = data?.accounts[0]?.id;
    if (!linkedAccountId) return;
    let principalPaise = 0;
    try {
      principalPaise = rupeesToPaise(loanAmount);
    } catch {
      return;
    }
    await mutate(
      "/api/v1/customer/deposits-loans",
      {
        method: "POST",
        body: { action: "APPLY_LOAN", linkedAccountId, productName: loanProduct, principalPaise, tenureMonths: Number(loanTenure) },
      },
      "Loan application submitted",
    );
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
      <div className="flex justify-end">
        <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
          <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Fixed & recurring deposits" subtitle="Server-calculated maturity in integer paise" />
          <CardBody className="space-y-4">
            <form onSubmit={(e) => void handleOpenDeposit(e)} className="grid gap-2 sm:grid-cols-4">
              <select value={depType} onChange={(e) => setDepType(e.target.value as "FD" | "RD")} className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink">
                <option value="FD">FD (7.1%)</option>
                <option value="RD">RD (6.8%)</option>
              </select>
              <input value={depAmount} onChange={(e) => setDepAmount(e.target.value)} placeholder="Amount (INR)" className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink" />
              <input type="number" min={3} max={120} value={depTenure} onChange={(e) => setDepTenure(e.target.value)} placeholder="Months" className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink" />
              <Button type="submit" size="sm" disabled={data.accounts.length === 0}>
                <Landmark className="size-3.5" /> Book
              </Button>
            </form>

            {data.deposits.length === 0 ? (
              <PortalEmptyState title="No active deposits" description="Book an FD or RD above to track maturity value." />
            ) : (
              <div className="space-y-2.5">
                {data.deposits.map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded-xl border border-line p-3 text-xs">
                    <div>
                      <p className="font-mono font-semibold text-ink">{d.certificateNo} ({d.type})</p>
                      <p className="text-[11px] text-muted">{d.tenureMonths} mo · {(d.interestRateBps / 100).toFixed(2)}% · Mat {d.maturityDate}</p>
                    </div>
                    <div className="text-right">
                      <p className="tabular font-bold text-ink">{formatINR(d.maturityAmountPaise)}</p>
                      <StatusBadge status={d.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Loans & EMI tracker" subtitle="Apply for credit with server-computed reducing-balance EMI" />
          <CardBody className="space-y-4">
            <form onSubmit={(e) => void handleApplyLoan(e)} className="grid gap-2 sm:grid-cols-4">
              <select value={loanProduct} onChange={(e) => setLoanProduct(e.target.value)} className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink">
                <option value="Personal Loan">Personal Loan</option>
                <option value="Home Loan">Home Loan</option>
                <option value="Vehicle Loan">Vehicle Loan</option>
              </select>
              <input value={loanAmount} onChange={(e) => setLoanAmount(e.target.value)} placeholder="Principal (INR)" className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink" />
              <input type="number" min={6} max={360} value={loanTenure} onChange={(e) => setLoanTenure(e.target.value)} placeholder="Months" className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink" />
              <Button type="submit" size="sm" disabled={data.accounts.length === 0}>Apply</Button>
            </form>

            {data.loans.length === 0 ? (
              <PortalEmptyState title="No loans" description="Submit a loan application to track approval status and EMI." />
            ) : (
              <div className="space-y-2.5">
                {data.loans.map((l) => (
                  <div key={l.id} className="flex items-center justify-between rounded-xl border border-line p-3 text-xs">
                    <div>
                      <p className="font-mono font-semibold text-ink">{l.loanNo} · {l.productName}</p>
                      <p className="text-[11px] text-muted">EMI {formatINR(l.emiPaise)} / mo · {l.tenureMonths} mo</p>
                    </div>
                    <div className="text-right">
                      <p className="tabular font-bold text-ink">{formatINR(l.outstandingPaise)}</p>
                      <StatusBadge status={l.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
