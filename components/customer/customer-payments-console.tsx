"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeftRight, Plus, RefreshCw } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { formatDateTime, formatINR } from "@/lib/format";
import { rupeesToPaise } from "@/lib/bank-engine/math";

interface PaymentsPayload {
  accounts: Array<{ id: string; accountNumber: string; ifsc: string; balancePaise: number; status: string }>;
  beneficiaries: Array<{ id: string; name: string; accountNumber: string; ifsc: string; bankName: string; category: string }>;
  upiProfiles: Array<{ id: string; upiId: string; enabled: boolean; dailyLimitPaise: number }>;
  fastags: Array<{ id: string; tagId: string; vehicleNumber: string; balancePaise: number; status: string }>;
  recentTransfers: Array<{ id: string; reference: string; channel: string; narration: string; debitPaise: number; creditPaise: number; postedAt: string }>;
}

export function CustomerPaymentsConsole() {
  const { data, loading, refreshing, error, refresh, mutate } = usePortalData<PaymentsPayload>("/api/v1/customer/payments");
  const [fromAcct, setFromAcct] = useState("");
  const [toAcct, setToAcct] = useState("");
  const [amount, setAmount] = useState("");
  const [channel, setChannel] = useState<"INTERNAL" | "NEFT" | "RTGS" | "IMPS" | "UPI">("IMPS");
  const [narration, setNarration] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [bName, setBName] = useState("");
  const [bAcct, setBAcct] = useState("");
  const [bIfsc, setBIfsc] = useState("");
  const [bBank, setBBank] = useState("");

  const handleTransfer = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    let amountPaise = 0;
    try {
      amountPaise = rupeesToPaise(amount);
      if (amountPaise <= 0) throw new Error("Amount must be positive.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Invalid amount.");
      return;
    }

    const source = fromAcct || data?.accounts[0]?.accountNumber || "";
    if (!source) {
      setFormError("No source account available.");
      return;
    }

    setSaving(true);
    const res = await mutate(
      "/api/v1/customer/payments",
      {
        method: "POST",
        body: {
          action: "TRANSFER",
          fromAccountNumber: source,
          toAccountNumber: toAcct.trim(),
          amountPaise,
          channel,
          narration: narration.trim() || `${channel} transfer`,
        },
      },
      "Transfer posted",
    );
    setSaving(false);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    setToAcct("");
    setAmount("");
    setNarration("");
  };

  const handleAddBeneficiary = async (e: FormEvent) => {
    e.preventDefault();
    const res = await mutate(
      "/api/v1/customer/payments",
      {
        method: "POST",
        body: {
          action: "ADD_BENEFICIARY",
          name: bName.trim(),
          accountNumber: bAcct.trim(),
          ifsc: bIfsc.trim().toUpperCase(),
          bankName: bBank.trim(),
          category: "EXTERNAL",
        },
      },
      "Beneficiary added",
      "A 4-hour cooling-off window applies for high-value transfers.",
    );
    if (res.ok) {
      setBName("");
      setBAcct("");
      setBIfsc("");
      setBBank("");
    }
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
          title="Fund transfer"
          subtitle="Atomic PostgreSQL double-entry transfers across Internal, NEFT, RTGS, IMPS, and UPI"
          action={
            <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
            </Button>
          }
        />
        <CardBody>
          <form onSubmit={(e) => void handleTransfer(e)} className="grid gap-3 md:grid-cols-5">
            <select
              value={fromAcct || data.accounts[0]?.accountNumber || ""}
              onChange={(e) => setFromAcct(e.target.value)}
              className="h-9 rounded-lg border border-line bg-surface px-3 font-mono text-xs text-ink outline-none focus:border-brand"
            >
              {data.accounts.length === 0 ? <option value="">No source account</option> : null}
              {data.accounts.map((a) => (
                <option key={a.id} value={a.accountNumber}>
                  {a.accountNumber} ({formatINR(a.balancePaise)})
                </option>
              ))}
            </select>
            <input
              required
              value={toAcct}
              onChange={(e) => setToAcct(e.target.value)}
              placeholder="Recipient account number"
              className="h-9 rounded-lg border border-line bg-surface px-3 font-mono text-xs text-ink outline-none focus:border-brand"
            />
            <input
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount (INR)"
              className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-brand"
            />
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as typeof channel)}
              className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-brand"
            >
              <option value="IMPS">IMPS</option>
              <option value="NEFT">NEFT</option>
              <option value="RTGS">RTGS</option>
              <option value="INTERNAL">Internal</option>
              <option value="UPI">UPI</option>
            </select>
            <Button type="submit" disabled={saving || data.accounts.length === 0}>
              <ArrowLeftRight className="size-3.5" /> {saving ? "Sending…" : "Send"}
            </Button>
          </form>
          <input
            value={narration}
            onChange={(e) => setNarration(e.target.value)}
            placeholder="Payment remark / narration (optional)"
            className="mt-3 h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-brand md:w-1/2"
          />
          {formError ? (
            <div className="mt-3">
              <Alert tone="danger" title="Transfer failed">
                <pre className="whitespace-pre-wrap font-mono text-xs">{formError}</pre>
              </Alert>
            </div>
          ) : null}
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Beneficiaries" subtitle="Manage payees with cooling-off controls" />
          <CardBody className="space-y-4">
            <form onSubmit={(e) => void handleAddBeneficiary(e)} className="grid gap-2 sm:grid-cols-2">
              <input required value={bName} onChange={(e) => setBName(e.target.value)} placeholder="Payee name" className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-brand" />
              <input required value={bAcct} onChange={(e) => setBAcct(e.target.value)} placeholder="Account number" className="h-9 rounded-lg border border-line bg-surface px-3 font-mono text-xs text-ink outline-none focus:border-brand" />
              <input required value={bIfsc} onChange={(e) => setBIfsc(e.target.value.toUpperCase())} placeholder="IFSC (e.g. HDFC0001234)" className="h-9 rounded-lg border border-line bg-surface px-3 font-mono text-xs text-ink outline-none focus:border-brand" />
              <input required value={bBank} onChange={(e) => setBBank(e.target.value)} placeholder="Bank name" className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-brand" />
              <Button type="submit" size="sm" className="sm:col-span-2 w-fit">
                <Plus className="size-3.5" /> Add beneficiary
              </Button>
            </form>

            {data.beneficiaries.length === 0 ? (
              <PortalEmptyState title="No beneficiaries saved" description="Add a payee above to speed up future transfers." />
            ) : (
              <ul className="space-y-2">
                {data.beneficiaries.map((b) => (
                  <li key={b.id} className="flex items-center justify-between rounded-lg border border-line p-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-ink">{b.name}</p>
                      <p className="font-mono text-[11px] text-muted">{b.accountNumber} · {b.ifsc}</p>
                    </div>
                    <span className="text-[11px] text-muted">{b.bankName}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="UPI & FASTag" subtitle="Linked handles and toll wallets" />
          <CardBody className="space-y-4">
            {data.upiProfiles.length === 0 ? (
              <PortalEmptyState title="No UPI profiles" description="No UPI handle is linked to your account yet." />
            ) : (
              <div className="space-y-2">
                {data.upiProfiles.map((u) => (
                  <div key={u.id} className="flex items-center justify-between rounded-lg border border-line p-3 text-xs">
                    <span className="font-mono font-semibold text-ink">{u.upiId}</span>
                    <StatusBadge status={u.enabled ? "ACTIVE" : "DISABLED"} />
                  </div>
                ))}
              </div>
            )}

            {data.fastags.length > 0 ? (
              <div className="space-y-2 border-t border-line pt-3">
                {data.fastags.map((f) => (
                  <div key={f.id} className="flex items-center justify-between rounded-lg border border-line p-3 text-xs">
                    <div>
                      <p className="font-semibold text-ink">{f.vehicleNumber}</p>
                      <p className="font-mono text-[11px] text-muted">{f.tagId}</p>
                    </div>
                    <span className="tabular font-bold text-ink">{formatINR(f.balancePaise)}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {data.recentTransfers.length > 0 ? (
              <div className="border-t border-line pt-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Recent transfers</p>
                <ul className="space-y-2 text-xs">
                  {data.recentTransfers.slice(0, 5).map((t) => (
                    <li key={t.id} className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-ink">{t.narration}</p>
                        <p className="text-[11px] text-muted">{formatDateTime(t.postedAt)}</p>
                      </div>
                      <span className="tabular font-semibold text-ink">
                        {formatINR(t.creditPaise > 0 ? t.creditPaise : t.debitPaise)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
