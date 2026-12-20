"use client";

import { useState, type FormEvent } from "react";
import { Briefcase, Laptop, ShieldAlert, User } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { useApp } from "@/components/providers/app-providers";
import { formatDateTime, formatINR } from "@/lib/format";
import type {
  BranchRecord,
  CorporateBatchRecord,
  CustomerRecord,
  DisputeRecord,
  SandboxSessionMeta,
} from "@/lib/bank-engine/types";

interface ProfileSnapshot {
  customer: CustomerRecord | null;
  branches: BranchRecord[];
  corporateBatches: CorporateBatchRecord[];
  disputes: DisputeRecord[];
  sessions: SandboxSessionMeta[];
}

export function CustomerProfileConsole() {
  const { data, loading, mutate, refresh } = useSandboxData<ProfileSnapshot>();
  const { notify } = useApp();
  const [tab, setTab] = useState<"PROFILE" | "CORPORATE" | "DISPUTES" | "SESSIONS">("PROFILE");

  const [batchPurpose, setBatchPurpose] = useState<"BULK_SALARY" | "VENDOR_PAYMENT">("BULK_SALARY");
  const [batchItems, setBatchItems] = useState("12");
  const [batchAmount, setBatchAmount] = useState("450000");

  const [disputeCategory, setDisputeCategory] = useState<DisputeRecord["category"]>("COMPLAINT");
  const [disputeSubject, setDisputeSubject] = useState("");
  const [disputeDesc, setDisputeDesc] = useState("");

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const c = data.customer;
  const homeBranch = data.branches.find((b) => b.id === c?.homeBranchId);

  async function handleRevokeSession(sessionId: string) {
    try {
      const res = await fetch(`/api/v1/me/sessions/${encodeURIComponent(sessionId)}`, { method: "DELETE" });
      if (!res.ok) {
        notify("error", "Session revoke unavailable", "Only active server sessions can be revoked.");
        return;
      }
      notify("success", "Session revoked");
      await refresh();
    } catch {
      notify("error", "Network error", "Unable to revoke session.");
    }
  }

  async function handleCreateBatch(e: FormEvent) {
    e.preventDefault();
    await mutate(
      "customer.createCorporateBatch",
      { purpose: batchPurpose, totalItems: Number(batchItems), totalAmount: batchAmount },
      "Corporate payment batch created for multi-level approval",
    );
  }

  async function handleRaiseDispute(e: FormEvent) {
    e.preventDefault();
    const res = await mutate(
      "customer.raiseDispute",
      { category: disputeCategory, subject: disputeSubject, description: disputeDesc },
      "Dispute ticket raised with SLA tracking",
    );
    if (res.ok) {
      setDisputeSubject("");
      setDisputeDesc("");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-surface2 p-1 w-fit">
        {(
          [
            ["PROFILE", "Identity & KYC"],
            ["CORPORATE", "Corporate Batches"],
            ["DISPUTES", "Disputes & Help"],
            ["SESSIONS", "Sessions & Security"],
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

      {tab === "PROFILE" && c ? (
        <Card>
          <CardHeader
            title="Customer profile & KYC record"
            subtitle="Sensitive identifiers are masked by policy"
            action={<StatusBadge status={c.kycStatus} />}
          />
          <CardBody className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            {[
              ["Full Name", c.fullName],
              ["Customer ID (CIF)", c.customerNo],
              ["Customer Type", c.customerType],
              ["PAN (masked)", c.panMasked],
              ["Mobile", c.mobile],
              ["Email", c.email],
              ["Date of Birth", c.dob],
              ["Risk Category", c.riskClass],
              ["Signature Serial No.", c.signatureSerialNo],
              ["Nominee", `${c.nomineeName || "—"} (${c.nomineeRelation || "—"})`],
              ["Home Branch", homeBranch ? `${homeBranch.name} (${homeBranch.ifsc})` : "—"],
              ["Address", c.address],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-line bg-surface2/40 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
                <p className="mt-1 font-medium text-ink">{value}</p>
              </div>
            ))}
          </CardBody>
        </Card>
      ) : null}

      {tab === "CORPORATE" ? (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card>
            <CardHeader title="New corporate batch" subtitle="Bulk salary / vendor file with dual approval" />
            <CardBody>
              <form onSubmit={handleCreateBatch} className="space-y-3">
                <Field label="Batch Purpose">
                  <Select value={batchPurpose} onChange={(e) => setBatchPurpose(e.target.value as typeof batchPurpose)}>
                    <option value="BULK_SALARY">Bulk Salary Disbursement</option>
                    <option value="VENDOR_PAYMENT">Vendor Payout Batch</option>
                  </Select>
                </Field>
                <Field label="Total Beneficiaries / Rows">
                  <Input required type="number" min="1" value={batchItems} onChange={(e) => setBatchItems(e.target.value)} className="font-mono tabular" />
                </Field>
                <Field label="Total Batch Amount (INR)">
                  <Input required type="number" min="1" value={batchAmount} onChange={(e) => setBatchAmount(e.target.value)} className="font-mono tabular" />
                </Field>
                <Button type="submit" className="w-full">
                  <Briefcase className="size-4" /> Submit Batch
                </Button>
              </form>
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Corporate payment batches" subtitle={`${data.corporateBatches.length} batch record(s)`} />
            <div className="divide-y divide-line">
              {data.corporateBatches.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="font-mono text-xs font-semibold text-brand">{b.batchNo}</p>
                    <p className="text-sm font-semibold text-ink">{b.purpose.replaceAll("_", " ")}</p>
                    <p className="text-xs text-muted">
                      {b.totalItems} items · Approvals {b.approvalsReceived}/{b.approvalsRequired} · {formatDateTime(b.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-ink tabular">{formatINR(b.totalAmountPaise)}</p>
                    <StatusBadge status={b.status} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {tab === "DISPUTES" ? (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card>
            <CardHeader title="Raise a dispute / complaint" subtitle="Tracked with automatic SLA due date" />
            <CardBody>
              <form onSubmit={handleRaiseDispute} className="space-y-3">
                <Field label="Category">
                  <Select value={disputeCategory} onChange={(e) => setDisputeCategory(e.target.value as DisputeRecord["category"])}>
                    <option value="COMPLAINT">General Complaint</option>
                    <option value="UNAUTHORIZED_TX">Unauthorized Transaction</option>
                    <option value="FAILED_PAYMENT">Failed Payment</option>
                    <option value="UPI_DISPUTE">UPI Dispute</option>
                    <option value="CARD_DISPUTE">Card Dispute</option>
                    <option value="ATM_CASH_ISSUE">ATM Cash Issue</option>
                    <option value="FASTAG_ISSUE">FASTag Issue</option>
                  </Select>
                </Field>
                <Field label="Subject">
                  <Input required value={disputeSubject} onChange={(e) => setDisputeSubject(e.target.value)} placeholder="Short issue summary" />
                </Field>
                <Field label="Description">
                  <Input required value={disputeDesc} onChange={(e) => setDisputeDesc(e.target.value)} placeholder="Details, reference ID, date" />
                </Field>
                <Button type="submit" className="w-full">
                  <ShieldAlert className="size-4" /> Submit Ticket
                </Button>
              </form>
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Your dispute tickets" subtitle={`${data.disputes.length} ticket(s)`} />
            <div className="divide-y divide-line">
              {data.disputes.map((d) => (
                <div key={d.id} className="space-y-1 px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-brand">{d.caseRef}</span>
                    <StatusBadge status={d.status} />
                  </div>
                  <p className="text-sm font-semibold text-ink">{d.subject}</p>
                  <p className="text-xs text-muted">{d.description}</p>
                  {d.resolutionNote ? (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">Resolution: {d.resolutionNote}</p>
                  ) : null}
                </div>
              ))}
              {data.disputes.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-muted">No disputes raised.</p>
              ) : null}
            </div>
          </Card>
        </div>
      ) : null}

      {tab === "SESSIONS" ? (
        <Card>
          <CardHeader title="Active devices & sessions" subtitle="Review and revoke sessions signed into your customer account" />
          <div className="divide-y divide-line">
            {data.sessions.map((s) => (
              <div key={s.sessionId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="flex items-center gap-3">
                  <Laptop className="size-4 text-brand" />
                  <div>
                    <p className="text-sm font-semibold text-ink">{s.deviceLabel}</p>
                    <p className="text-xs text-muted">
                      Issued {formatDateTime(s.issuedAt)} · Last seen {formatDateTime(s.lastSeenAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={s.revoked ? "REVOKED" : "ACTIVE"} />
                  {!s.revoked ? (
                    <Button size="sm" variant="secondary" onClick={() => handleRevokeSession(s.sessionId)}>
                      Revoke
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
            {data.sessions.length === 0 ? (
              <div className="flex items-center gap-2 px-5 py-8 text-sm text-muted">
                <User className="size-4" /> Current browser session is active via signed HTTP-only cookie.
              </div>
            ) : null}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
