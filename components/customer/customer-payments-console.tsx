"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeftRight, Plus, QrCode, Repeat, Trash2, Car } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { FastagCardPreview } from "@/components/banking/visual-assets";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { formatDateTime, formatINR, formatShortDate } from "@/lib/format";
import type {
  BankAccount,
  BeneficiaryRecord,
  FastagRecord,
  StandingInstructionRecord,
  UpiProfileRecord,
} from "@/lib/bank-engine/types";

interface PaymentsSnapshot {
  accounts: BankAccount[];
  beneficiaries: BeneficiaryRecord[];
  upiProfiles: UpiProfileRecord[];
  fastags: FastagRecord[];
  standingInstructions: StandingInstructionRecord[];
}

function DeterministicQrSvg({ value }: { value: string }) {
  const size = 11;
  const cells: Array<{ x: number; y: number }> = [];
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const corner = (x < 3 && y < 3) || (x >= size - 3 && y < 3) || (x < 3 && y >= size - 3);
      const border = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const bit = ((hash >>> ((x * 7 + y * 13) % 31)) ^ (x * y + x + y)) & 1;
      if (corner ? (x === 1 && y === 1 ? false : border || x === 2 || y === 2 || x === size - 3 || y === size - 3 || true) : bit === 1) {
        if (corner && ((x === 1 && y === 1) || (x === size - 2 && y === 1) || (x === 1 && y === size - 2))) continue;
        cells.push({ x, y });
      }
    }
  }
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="size-36 rounded-lg border border-line bg-white p-2"
      role="img"
      aria-label={`Sandbox UPI QR for ${value}`}
    >
      {cells.map((c) => (
        <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={0.92} height={0.92} fill="#0f3d6e" rx={0.12} />
      ))}
    </svg>
  );
}

export function CustomerPaymentsConsole() {
  const { data, loading, mutate } = useSandboxData<PaymentsSnapshot>();
  const [tab, setTab] = useState<"TRANSFER" | "BENEFICIARIES" | "UPI" | "FASTAG" | "STANDING">("TRANSFER");

  const [fromAccountId, setFromAccountId] = useState("");
  const [toLabel, setToLabel] = useState("");
  const [toAccountNumber, setToAccountNumber] = useState("");
  const [amount, setAmount] = useState("1000");
  const [rail, setRail] = useState<"INTERNAL" | "NEFT_SANDBOX" | "RTGS_SANDBOX" | "IMPS_SANDBOX" | "UPI_SANDBOX">("IMPS_SANDBOX");
  const [narration, setNarration] = useState("Monthly transfer");

  const [benName, setBenName] = useState("");
  const [benAcc, setBenAcc] = useState("");
  const [benIfsc, setBenIfsc] = useState("");
  const [benBank, setBenBank] = useState("");
  const [benLimit, setBenLimit] = useState("50000");

  const [upiVpa, setUpiVpa] = useState("demo.merchant@sandbox");
  const [upiAmt, setUpiAmt] = useState("250");
  const [upiLimit, setUpiLimit] = useState("");

  const [rechargeAmt, setRechargeAmt] = useState("500");

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const selectedAccId = fromAccountId || data.accounts[0]?.id || "";
  const upi = data.upiProfiles[0];

  async function handleTransfer(e: FormEvent) {
    e.preventDefault();
    const res = await mutate(
      "customer.transfer",
      {
        fromAccountId: selectedAccId,
        toLabel: toLabel || "Beneficiary",
        toAccountNumber: toAccountNumber || undefined,
        amount,
        rail,
        narration,
        idempotencyKey: `tx-${Date.now()}`,
      },
      `Transfer submitted via ${rail}`,
    );
    if (res.ok) {
      setToLabel("");
      setToAccountNumber("");
    }
  }

  async function handleAddBeneficiary(e: FormEvent) {
    e.preventDefault();
    const res = await mutate(
      "customer.addBeneficiary",
      { name: benName, accountNumber: benAcc, ifsc: benIfsc, bankName: benBank, dailyLimit: benLimit },
      "Beneficiary added (cooling-off active)",
    );
    if (res.ok) {
      setBenName("");
      setBenAcc("");
      setBenIfsc("");
      setBenBank("");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-surface2 p-1 w-fit">
        {(
          [
            ["TRANSFER", "Send Money"],
            ["BENEFICIARIES", "Beneficiaries"],
            ["UPI", "UPI Sandbox"],
            ["FASTAG", "FASTag Sandbox"],
            ["STANDING", "Standing Instructions"],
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

      {tab === "TRANSFER" ? (
        <Card>
          <CardHeader
            title="Funds transfer"
            subtitle="Internal, NEFT, RTGS, IMPS, and UPI — Sandbox Adapters post to the double-entry ledger"
          />
          <CardBody className="space-y-4">
            <Alert tone="info" title="Sandbox Adapter Notice">
              External rails (NEFT/RTGS/IMPS/UPI) are simulated locally with idempotency protection and never hit NPCI or RBI networks.
            </Alert>
            <form onSubmit={handleTransfer} className="grid gap-4 sm:grid-cols-2">
              <Field label="Debit Account">
                <Select value={selectedAccId} onChange={(e) => setFromAccountId(e.target.value)}>
                  {data.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.accountNumber} — {formatINR(a.ledgerBalancePaise - a.holdBalancePaise - a.lienBalancePaise)} avail
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Payment Rail">
                <Select value={rail} onChange={(e) => setRail(e.target.value as typeof rail)}>
                  <option value="INTERNAL">Internal Account Transfer</option>
                  <option value="IMPS_SANDBOX">IMPS (Sandbox Adapter)</option>
                  <option value="NEFT_SANDBOX">NEFT (Sandbox Adapter)</option>
                  <option value="RTGS_SANDBOX">RTGS (Sandbox Adapter — high value)</option>
                  <option value="UPI_SANDBOX">UPI (Sandbox Adapter)</option>
                </Select>
              </Field>
              <Field label="Saved Beneficiary (optional quick fill)">
                <Select
                  value=""
                  onChange={(e) => {
                    const b = data.beneficiaries.find((x) => x.id === e.target.value);
                    if (b) {
                      setToLabel(b.name);
                      setToAccountNumber(b.accountNumber);
                    }
                  }}
                >
                  <option value="">Choose saved payee…</option>
                  {data.beneficiaries.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} — {b.bankName} ({b.ifsc})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Recipient Name / Label">
                <Input required value={toLabel} onChange={(e) => setToLabel(e.target.value)} placeholder="e.g. Rajesh Verma" />
              </Field>
              <Field label="Recipient Account Number (optional for external)">
                <Input value={toAccountNumber} onChange={(e) => setToAccountNumber(e.target.value)} className="font-mono" placeholder="Account number" />
              </Field>
              <Field label="Amount (INR)">
                <Input required type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="font-mono tabular" />
              </Field>
              <Field label="Narration / Remark" className="sm:col-span-2">
                <Input value={narration} onChange={(e) => setNarration(e.target.value)} />
              </Field>
              <div className="sm:col-span-2">
                <Button type="submit">
                  <ArrowLeftRight className="size-4" />
                  Initiate Transfer
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      {tab === "BENEFICIARIES" ? (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader title="Add beneficiary" subtitle="IFSC-validated with cooling-off window" />
            <CardBody>
              <form onSubmit={handleAddBeneficiary} className="space-y-3">
                <Field label="Beneficiary Name">
                  <Input required value={benName} onChange={(e) => setBenName(e.target.value)} />
                </Field>
                <Field label="Account Number">
                  <Input required value={benAcc} onChange={(e) => setBenAcc(e.target.value)} className="font-mono" />
                </Field>
                <Field label="IFSC Code">
                  <Input required value={benIfsc} onChange={(e) => setBenIfsc(e.target.value.toUpperCase())} placeholder="SYNTH000056" className="font-mono" />
                </Field>
                <Field label="Bank Name">
                  <Input required value={benBank} onChange={(e) => setBenBank(e.target.value)} />
                </Field>
                <Field label="Daily Limit (INR)">
                  <Input type="number" min="100" value={benLimit} onChange={(e) => setBenLimit(e.target.value)} className="font-mono tabular" />
                </Field>
                <Button type="submit" className="w-full">
                  <Plus className="size-4" /> Add Payee
                </Button>
              </form>
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Saved beneficiaries" subtitle={`${data.beneficiaries.length} registered payee(s)`} />
            <div className="divide-y divide-line">
              {data.beneficiaries.map((b) => (
                <div key={b.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-ink">{b.name}</p>
                    <p className="font-mono text-xs text-muted">
                      {b.accountNumber} · {b.ifsc} · {b.bankName}
                    </p>
                    <p className="text-[11px] text-muted">
                      Limit: {formatINR(b.dailyLimitPaise)}/day · Cooling-off ends {formatShortDate(b.coolingOffEndsAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={b.category} />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => mutate("customer.deleteBeneficiary", { id: b.id }, "Beneficiary removed")}
                      aria-label={`Remove ${b.name}`}
                    >
                      <Trash2 className="size-4 text-danger" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {tab === "UPI" ? (
        <Card>
          <CardHeader
            title="UPI Sandbox Adapter"
            subtitle="Simulated VPA payments, QR code generation, and daily limit control"
            action={upi ? <StatusBadge status={upi.enabled ? "ACTIVE" : "LOCKED"} /> : null}
          />
          <CardBody className="space-y-5">
            <Alert tone="warning" title="No live UPI PIN or NPCI connectivity">
              Real UPI PIN authentication requires licensed PSP/NPCI hardware modules. This screen simulates UPI transfers locally against your sandbox ledger.
            </Alert>
            {upi ? (
              <div className="grid gap-6 md:grid-cols-2">
                <div className="flex flex-col items-start gap-4 rounded-xl border border-line bg-surface2/40 p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <QrCode className="size-4 text-brand" /> Receive via Sandbox QR
                  </div>
                  <DeterministicQrSvg value={upi.upiId} />
                  <div>
                    <p className="text-xs text-muted">Your Sandbox UPI ID</p>
                    <p className="font-mono text-sm font-bold text-ink">{upi.upiId}</p>
                    <p className="mt-1 text-xs text-muted">Daily limit: {formatINR(upi.dailyLimitPaise)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant={upi.enabled ? "secondary" : "primary"}
                      onClick={() => mutate("customer.toggleUpi", { enabled: !upi.enabled }, `UPI ${upi.enabled ? "disabled" : "enabled"}`)}
                    >
                      {upi.enabled ? "Disable UPI" : "Enable UPI"}
                    </Button>
                    <Input
                      type="number"
                      placeholder="New limit ₹"
                      value={upiLimit}
                      onChange={(e) => setUpiLimit(e.target.value)}
                      className="h-8 w-28 font-mono text-xs"
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (!upiLimit) return;
                        void mutate("customer.toggleUpi", { dailyLimit: upiLimit }, "UPI daily limit updated");
                        setUpiLimit("");
                      }}
                    >
                      Update Limit
                    </Button>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void mutate(
                      "customer.transfer",
                      {
                        fromAccountId: upi.linkedAccountId,
                        toLabel: upiVpa,
                        amount: upiAmt,
                        rail: "UPI_SANDBOX",
                        narration: `UPI Sandbox payment to ${upiVpa}`,
                        idempotencyKey: `upi-${Date.now()}`,
                      },
                      `UPI Sandbox sent ${upiAmt} INR to ${upiVpa}`,
                    );
                  }}
                  className="space-y-4"
                >
                  <p className="text-sm font-semibold text-ink">Send to UPI ID (Sandbox)</p>
                  <Field label="Recipient VPA">
                    <Input required value={upiVpa} onChange={(e) => setUpiVpa(e.target.value)} className="font-mono" />
                  </Field>
                  <Field label="Amount (INR)">
                    <Input required type="number" min="1" step="0.01" value={upiAmt} onChange={(e) => setUpiAmt(e.target.value)} className="font-mono tabular" />
                  </Field>
                  <Button type="submit" disabled={!upi.enabled}>
                    Pay via UPI Sandbox
                  </Button>
                </form>
              </div>
            ) : (
              <p className="text-sm text-muted">No UPI profile found for this customer.</p>
            )}
          </CardBody>
        </Card>
      ) : null}

      {tab === "FASTAG" ? (
        <div className="space-y-5">
          {data.fastags.map((tag) => (
            <Card key={tag.id}>
              <CardHeader
                title={`${tag.vehicleNumber} — ${tag.vehicleClass}`}
                subtitle={`Tag ID: ${tag.tagId} · Sandbox NETC adapter`}
                action={<StatusBadge status={tag.status} />}
              />
              <CardBody className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-4">
                  <FastagCardPreview
                    tagId={tag.tagId}
                    vehicleNumber={tag.vehicleNumber}
                    vehicleClass={tag.vehicleClass}
                    balancePaise={tag.balancePaise}
                    status={tag.status}
                    autoRecharge={tag.autoRecharge}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      type="number"
                      min="100"
                      value={rechargeAmt}
                      onChange={(e) => setRechargeAmt(e.target.value)}
                      className="h-9 w-28 font-mono text-sm tabular"
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        mutate("customer.rechargeFastag", { id: tag.id, amount: rechargeAmt }, "FASTag recharged (Sandbox)")
                      }
                    >
                      <Car className="size-4" /> Recharge Wallet
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        mutate("customer.toggleFastag", { id: tag.id, autoRecharge: !tag.autoRecharge }, "Auto-recharge toggled")
                      }
                    >
                      Auto-Recharge: {tag.autoRecharge ? "ON" : "OFF"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        mutate(
                          "customer.toggleFastag",
                          { id: tag.id, status: tag.status === "ACTIVE" ? "BLOCKED" : "ACTIVE" },
                          "FASTag status updated",
                        )
                      }
                    >
                      {tag.status === "ACTIVE" ? "Block Tag" : "Activate Tag"}
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Recent toll & recharge log</p>
                  <div className="divide-y divide-line rounded-lg border border-line">
                    {tag.transactions.map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <div>
                          <p className="font-medium text-ink">{tx.tollPlaza}</p>
                          <p className="text-muted">{formatDateTime(tx.at)}</p>
                        </div>
                        <span className="font-mono font-semibold text-ink tabular">{formatINR(tx.amountPaise)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "STANDING" ? (
        <Card>
          <CardHeader title="Standing instructions" subtitle="Automated recurring payment mandates" />
          <div className="divide-y divide-line">
            {data.standingInstructions.map((si) => (
              <div key={si.id} className="flex items-center justify-between gap-3 px-5 py-4">
                <div className="flex items-center gap-3">
                  <Repeat className="size-4 text-brand" />
                  <div>
                    <p className="text-sm font-semibold text-ink">{si.toLabel}</p>
                    <p className="text-xs text-muted">
                      {si.frequency} · Next run: {formatShortDate(si.nextRunDate)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold text-ink tabular">{formatINR(si.amountPaise)}</span>
                  <StatusBadge status={si.status} />
                </div>
              </div>
            ))}
            {data.standingInstructions.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">No standing instructions configured.</p>
            ) : null}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
