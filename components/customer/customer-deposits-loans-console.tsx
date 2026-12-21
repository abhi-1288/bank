"use client";

import { useState, type FormEvent } from "react";
import { Calculator, Landmark } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { FdCertificatePreview } from "@/components/banking/visual-assets";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import {
  calculateFdMaturityPaise,
  calculateLoanEmiPaise,
  calculateRdMaturityPaise,
} from "@/lib/bank-engine/math";
import { formatINR, formatShortDate } from "@/lib/format";
import type { BankAccount, DepositRecord, LoanRecord } from "@/lib/bank-engine/types";

interface DepositsLoansSnapshot {
  accounts: BankAccount[];
  deposits: DepositRecord[];
  loans: LoanRecord[];
}

export function CustomerDepositsLoansConsole() {
  const { data, loading, mutate } = useSandboxData<DepositsLoansSnapshot>();
  const [tab, setTab] = useState<"DEPOSITS" | "LOANS">("DEPOSITS");

  const [depType, setDepType] = useState<"FD" | "RD">("FD");
  const [depAccountId, setDepAccountId] = useState("");
  const [depAmount, setDepAmount] = useState("25000");
  const [depTenure, setDepTenure] = useState("12");
  const [payoutMode, setPayoutMode] = useState<"CUMULATIVE" | "NON_CUMULATIVE">("CUMULATIVE");
  const [autoRenew, setAutoRenew] = useState(true);
  const [nomineeName, setNomineeName] = useState("");

  const [loanProduct, setLoanProduct] = useState("Personal Loan");
  const [loanAmount, setLoanAmount] = useState("200000");
  const [loanTenure, setLoanTenure] = useState("36");
  const [loanRate, setLoanRate] = useState("10.5");
  const [collateral, setCollateral] = useState("");
  const [guarantor, setGuarantor] = useState("");

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const selectedAccId = depAccountId || data.accounts[0]?.id || "";
  const depPaise = Math.max(0, Math.round(Number(depAmount || 0) * 100));
  const depMonths = Math.max(3, Math.min(120, Number(depTenure || 12)));
  const depRateBps = depType === "FD" ? 710 : 690;
  const fdCalc = calculateFdMaturityPaise(depPaise, depRateBps, depMonths, payoutMode);
  const rdCalc = calculateRdMaturityPaise(depPaise, depRateBps, depMonths);

  const loanPaise = Math.max(0, Math.round(Number(loanAmount || 0) * 100));
  const loanMonths = Math.max(6, Math.min(360, Number(loanTenure || 36)));
  const loanRateBps = Math.round(Number(loanRate || 10.5) * 100);
  const emiCalc = calculateLoanEmiPaise(loanPaise || 100000, loanRateBps, loanMonths);

  async function handleBookDeposit(e: FormEvent) {
    e.preventDefault();
    await mutate(
      "customer.openDeposit",
      {
        accountId: selectedAccId,
        type: depType,
        amount: depAmount,
        tenureMonths: depMonths,
        payoutMode,
        autoRenew,
        nomineeName,
      },
      `${depType} booked successfully`,
    );
  }

  async function handleApplyLoan(e: FormEvent) {
    e.preventDefault();
    await mutate(
      "customer.applyLoan",
      {
        linkedAccountId: selectedAccId,
        productName: loanProduct,
        amount: loanAmount,
        tenureMonths: loanMonths,
        ratePercent: Number(loanRate),
        collateral,
        guarantor,
      },
      "Loan application routed for human credit review",
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1 rounded-lg bg-surface2 p-1 w-fit">
        {(
          [
            ["DEPOSITS", "Fixed & Recurring Deposits"],
            ["LOANS", "Loans & EMI Planner"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === k ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "DEPOSITS" ? (
        <div className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="Book FD / RD" subtitle="Indicative quarterly-compounded Indian retail deposit rates" />
              <CardBody>
                <form onSubmit={handleBookDeposit} className="grid gap-4 sm:grid-cols-2">
                  <Field label="Deposit Type">
                    <Select value={depType} onChange={(e) => setDepType(e.target.value as "FD" | "RD")}>
                      <option value="FD">Fixed Deposit (FD) — 7.10% p.a.</option>
                      <option value="RD">Recurring Deposit (RD) — 6.90% p.a.</option>
                    </Select>
                  </Field>
                  <Field label="Funding Account">
                    <Select value={selectedAccId} onChange={(e) => setDepAccountId(e.target.value)}>
                      {data.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.accountNumber} ({formatINR(a.ledgerBalancePaise)})
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={depType === "FD" ? "Principal Amount (INR)" : "Monthly Installment (INR)"}>
                    <Input required type="number" min="1000" value={depAmount} onChange={(e) => setDepAmount(e.target.value)} className="font-mono tabular" />
                  </Field>
                  <Field label="Tenure (months)">
                    <Input required type="number" min="3" max="120" value={depTenure} onChange={(e) => setDepTenure(e.target.value)} className="font-mono tabular" />
                  </Field>
                  <Field label="Payout Mode">
                    <Select value={payoutMode} onChange={(e) => setPayoutMode(e.target.value as "CUMULATIVE" | "NON_CUMULATIVE")}>
                      <option value="CUMULATIVE">Cumulative (at maturity)</option>
                      <option value="NON_CUMULATIVE">Non-Cumulative (periodic interest)</option>
                    </Select>
                  </Field>
                  <Field label="Nominee Name">
                    <Input value={nomineeName} onChange={(e) => setNomineeName(e.target.value)} placeholder="Optional" />
                  </Field>
                  <label className="flex items-center gap-2 text-xs text-muted sm:col-span-2">
                    <input type="checkbox" checked={autoRenew} onChange={(e) => setAutoRenew(e.target.checked)} className="rounded border-line" />
                    Enable auto-renewal on maturity
                  </label>
                  <div className="sm:col-span-2">
                    <Button type="submit">
                      <Landmark className="size-4" /> Open {depType}
                    </Button>
                  </div>
                </form>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Maturity calculator" subtitle={`${(depRateBps / 100).toFixed(2)}% p.a.`} />
              <CardBody className="space-y-4">
                <div>
                  <p className="text-xs text-muted">Total Invested</p>
                  <p className="font-mono text-lg font-bold text-ink tabular">
                    {formatINR(depType === "FD" ? depPaise : rdCalc.totalDepositedPaise)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted">Estimated Interest</p>
                  <p className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular">
                    +{formatINR(depType === "FD" ? fdCalc.interestPaise : rdCalc.interestPaise)}
                  </p>
                </div>
                <div className="border-t border-line pt-3">
                  <p className="text-xs text-muted">Maturity Value</p>
                  <p className="font-mono text-2xl font-bold text-brand tabular">
                    {formatINR(depType === "FD" ? fdCalc.maturityAmountPaise : rdCalc.maturityAmountPaise)}
                  </p>
                </div>
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader title="Your deposit certificates" subtitle={`${data.deposits.length} FD/RD account(s)`} />
            {data.deposits.length > 0 ? (
              <div className="grid gap-4 border-b border-line p-5 sm:grid-cols-2">
                {data.deposits.map((d) => (
                  <FdCertificatePreview
                    key={d.id}
                    certificateNo={d.certificateNo}
                    type={d.type}
                    principalPaise={d.principalOrInstallmentPaise}
                    maturityAmountPaise={d.maturityAmountPaise}
                    interestRateBps={d.interestRateBps}
                    tenureMonths={d.tenureMonths}
                    maturityDate={d.maturityDate}
                  />
                ))}
              </div>
            ) : null}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-5 py-3">Certificate</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Principal / Inst.</th>
                    <th className="px-4 py-3">Rate / Tenure</th>
                    <th className="px-4 py-3 text-right">Maturity Value</th>
                    <th className="px-4 py-3">Maturity Date</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.deposits.map((d) => (
                    <tr key={d.id} className="hover:bg-surface2/40">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-brand">{d.certificateNo}</td>
                      <td className="px-4 py-3 text-xs">{d.type}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular">{formatINR(d.principalOrInstallmentPaise)}</td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {(d.interestRateBps / 100).toFixed(2)}% · {d.tenureMonths}m
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular">
                        {formatINR(d.maturityAmountPaise)}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">{formatShortDate(d.maturityDate)}</td>
                      <td className="px-5 py-3"><StatusBadge status={d.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-6">
          <Alert tone="info" title="Human credit approval required">
            Loan applications are never auto-approved or auto-disbursed. Every submission enters the maker-checker queue for credit officer review.
          </Alert>
          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="Apply for a loan" subtitle="Retail, agriculture, MSME, or secured lending products" />
              <CardBody>
                <form onSubmit={handleApplyLoan} className="grid gap-4 sm:grid-cols-2">
                  <Field label="Loan Product">
                    <Select
                      value={loanProduct}
                      onChange={(e) => {
                        setLoanProduct(e.target.value);
                        if (e.target.value === "Home Loan") setLoanRate("8.75");
                        else if (e.target.value === "Vehicle Loan") setLoanRate("9.25");
                        else if (e.target.value === "Education Loan") setLoanRate("9.0");
                        else setLoanRate("10.5");
                      }}
                    >
                      <option>Personal Loan</option>
                      <option>Home Loan</option>
                      <option>Vehicle Loan</option>
                      <option>Education Loan</option>
                      <option>Gold Loan</option>
                      <option>Business / MSME Loan</option>
                    </Select>
                  </Field>
                  <Field label="Linked Repayment Account">
                    <Select value={selectedAccId} onChange={(e) => setDepAccountId(e.target.value)}>
                      {data.accounts.map((a) => (
                        <option key={a.id} value={a.id}>{a.accountNumber}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Principal Amount (INR)">
                    <Input required type="number" min="10000" value={loanAmount} onChange={(e) => setLoanAmount(e.target.value)} className="font-mono tabular" />
                  </Field>
                  <Field label="Tenure (months)">
                    <Input required type="number" min="6" max="360" value={loanTenure} onChange={(e) => setLoanTenure(e.target.value)} className="font-mono tabular" />
                  </Field>
                  <Field label="Indicative Rate (% p.a.)">
                    <Input type="number" step="0.05" value={loanRate} onChange={(e) => setLoanRate(e.target.value)} className="font-mono tabular" />
                  </Field>
                  <Field label="Collateral / Security">
                    <Input value={collateral} onChange={(e) => setCollateral(e.target.value)} placeholder="Property / FD / Unsecured" />
                  </Field>
                  <Field label="Guarantor Name" className="sm:col-span-2">
                    <Input value={guarantor} onChange={(e) => setGuarantor(e.target.value)} placeholder="Optional" />
                  </Field>
                  <div className="sm:col-span-2">
                    <Button type="submit">
                      <Calculator className="size-4" /> Submit Application
                    </Button>
                  </div>
                </form>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="EMI preview" subtitle="Reducing-balance schedule" />
              <CardBody className="space-y-3">
                <div>
                  <p className="text-xs text-muted">Estimated Monthly EMI</p>
                  <p className="font-mono text-2xl font-bold text-brand tabular">{formatINR(emiCalc.emiPaise)}</p>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Total Interest</span>
                  <span className="font-mono font-semibold text-ink tabular">{formatINR(emiCalc.totalInterestPaise)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Total Payable</span>
                  <span className="font-mono font-semibold text-ink tabular">{formatINR(emiCalc.totalPayablePaise)}</span>
                </div>
                <div className="border-t border-line pt-3">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">First 4 installments</p>
                  <div className="space-y-1.5 text-[11px]">
                    {emiCalc.schedule.slice(0, 4).map((row) => (
                      <div key={row.month} className="flex justify-between font-mono text-muted">
                        <span>M{row.month}</span>
                        <span>P: {formatINR(row.principalPaise)}</span>
                        <span>I: {formatINR(row.interestPaise)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader title="Active & applied loans" subtitle={`${data.loans.length} loan record(s)`} />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-5 py-3">Loan No</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3 text-right">Principal</th>
                    <th className="px-4 py-3 text-right">Outstanding</th>
                    <th className="px-4 py-3 text-right">EMI</th>
                    <th className="px-4 py-3">NPA Class</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.loans.map((l) => (
                    <tr key={l.id} className="hover:bg-surface2/40">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-brand">{l.loanNo}</td>
                      <td className="px-4 py-3 text-xs">{l.productName}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular">{formatINR(l.principalPaise)}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-ink tabular">{formatINR(l.outstandingPaise)}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular">{formatINR(l.emiPaise)}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted">{l.npaClass}</td>
                      <td className="px-5 py-3"><StatusBadge status={l.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
