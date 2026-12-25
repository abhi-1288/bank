"use client";

import { CheckCircle2, RefreshCw } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
<<<<<<< HEAD
import { ApprovalsConsole } from "@/components/head-office/approvals-console";
import { formatDateTime, formatINR } from "@/lib/format";
import { useBranchOperationsData } from "@/components/banking/use-branch-data";
import type { BankAccount, ChequeBookRecord, DisputeRecord } from "@/lib/bank-engine/types";
=======
import { formatDateTime, formatINR } from "@/lib/format";
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6

interface BranchOperationsPayload {
  kycQueue: Array<{ id: string; customerNo: string; fullName: string; status: string; createdAt: string }>;
  disputes: Array<{ id: string; caseRef: string; category: string; subject: string; status: string; slaDueDate: string }>;
  approvals: Array<{ id: string; title: string; actionType: string; makerName: string; status: string; amountPaise: number | null; createdAt: string }>;
  loans: Array<{ id: string; loanNo: string; productName: string; principalPaise: number; emiPaise: number; status: string; customerName: string }>;
  chequeBooks: Array<{ id: string; startSerial: number; endSerial: number; status: string; requestedAt: string }>;
}

export function BranchOperationsConsole() {
<<<<<<< HEAD
  const { data, loading, error, refresh } = useBranchOperationsData();
  const [tab, setTab] = useState<"ACCOUNTS" | "CHEQUES" | "DISPUTES" | "APPROVALS">("ACCOUNTS");
  const [lienInputs, setLienInputs] = useState<Record<string, string>>({});
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
=======
  const { data, loading, refreshing, error, refresh, mutate } = usePortalData<BranchOperationsPayload>(
    "/api/v1/branch/operations",
  );
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6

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
          <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh queues
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
<<<<<<< HEAD
          <CardHeader
            title="Account freeze, lien & lifecycle controls"
            subtitle="All control updates generate immutable audit trail entries"
          />
          <div className="divide-y divide-line">
            {data.accounts.map((acc) => (
              <div key={acc.id} className="flex flex-col gap-3 p-5 xl:flex-row xl:items-center xl:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-ink">{acc.accountNumber}</span>
                    <span className="font-mono text-muted">{acc.ifsc}</span>
                    <StatusBadge status={acc.status} />
                    {acc.freezeMode !== "NONE" ? <StatusBadge status={acc.freezeMode} /> : null}
                  </div>
                  <p className="text-xs text-muted">
                    {acc.productName} · Ledger: <span className="font-mono font-semibold text-ink">{formatINR(acc.ledgerBalancePaise)}</span> · Lien:{" "}
                    <span className="font-mono font-semibold text-ink">{formatINR(acc.lienBalancePaise)}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      refresh()
                    }
                  >
                    Debit Freeze
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      refresh()
                    }
                  >
                    Full Freeze
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      refresh()
                    }
                  >
                    Unfreeze
                  </Button>
                  <Input
                    value={lienInputs[acc.id] ?? ""}
                    onChange={(e) => setLienInputs((p) => ({ ...p, [acc.id]: e.target.value }))}
                    placeholder="Lien ₹"
                    className="h-8 w-24 font-mono text-xs"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const val = lienInputs[acc.id];
                      if (!val) return;
                      refresh();
                      setLienInputs((p) => ({ ...p, [acc.id]: "" }));
                    }}
                  >
                    Mark Lien
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {tab === "CHEQUES" ? (
        <Card>
          <CardHeader title="Cheque book servicing" subtitle="Issue, dispatch, and track customer cheque books" />
          <div className="divide-y divide-line">
            {data.chequeBooks.map((cb) => (
              <div key={cb.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-mono text-sm font-semibold text-ink">
                    Series {cb.startSerial} – {cb.endSerial}
                  </p>
                  <p className="text-xs text-muted">
                    Leaves used: {cb.leavesUsed} · Stopped: {cb.stoppedSerials.length} · Requested {formatDateTime(cb.requestedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={cb.status} />
                  {cb.status !== "ISSUED" && cb.status !== "DELIVERED" ? (
                    <Button
                      size="sm"
                      onClick={() => refresh()}
                    >
                      Issue
                    </Button>
                  ) : null}
                  {cb.status === "ISSUED" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => refresh()}
                    >
                      Mark Delivered
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
            {data.chequeBooks.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-muted">No cheque book requests in queue.</p>
            ) : null}
          </div>
        </Card>
      ) : null}

      {tab === "DISPUTES" ? (
        <Card>
          <CardHeader title="Disputes & complaints resolution" subtitle="SLA due dates and resolution notes" />
          <div className="divide-y divide-line">
            {data.disputes.map((d) => (
              <div key={d.id} className="flex flex-col gap-3 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-brand">{d.caseRef}</span>
                    <span className="text-muted">{d.category}</span>
                    <StatusBadge status={d.status} />
                  </div>
                  <p className="text-sm font-semibold text-ink">{d.subject}</p>
                  <p className="text-xs text-muted">{d.description}</p>
                  {d.resolutionNote ? (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">Note: {d.resolutionNote}</p>
                  ) : null}
                </div>
                {d.status !== "RESOLVED" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      value={resolutionNotes[d.id] ?? ""}
                      onChange={(e) => setResolutionNotes((p) => ({ ...p, [d.id]: e.target.value }))}
                      placeholder="Resolution note…"
                      className="h-9 w-48"
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        refresh(
                          "branch.updateDispute",
                          { id: d.id, status: "RESOLVED", resolutionNote: resolutionNotes[d.id] || "Resolved by branch." },
                          `Dispute ${d.caseRef} resolved`,
=======
          <CardHeader title="KYC verification queue" subtitle="Customers pending branch KYC approval" />
          <CardBody>
            {data.kycQueue.length === 0 ? (
              <PortalEmptyState title="KYC queue is clear" description="All branch customers have completed KYC review." />
            ) : (
              <div className="space-y-2.5">
                {data.kycQueue.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
                    <div>
                      <p className="text-xs font-semibold text-ink">{c.fullName}</p>
                      <p className="font-mono text-[11px] text-muted">{c.customerNo} · {formatDateTime(c.createdAt)}</p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() =>
                        void mutate(
                          "/api/v1/branch/operations",
                          { method: "POST", body: { action: "VERIFY_KYC", customerId: c.id, status: "ACTIVE" } },
                          "KYC verified",
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
                        )
                      }
                    >
                      <CheckCircle2 className="size-3.5" /> Verify
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Disputes & servicing" subtitle="Open branch customer complaints" />
          <CardBody>
            {data.disputes.length === 0 ? (
              <PortalEmptyState title="No disputes" description="No servicing disputes are assigned to this branch." />
            ) : (
              <div className="space-y-2.5">
                {data.disputes.map((d) => (
                  <div key={d.id} className="flex items-start justify-between gap-3 rounded-xl border border-line p-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-ink">{d.caseRef}</span>
                        <StatusBadge status={d.status} />
                      </div>
                      <p className="text-xs text-ink">{d.subject}</p>
                      <p className="text-[11px] text-muted">{d.category} · SLA {formatDateTime(d.slaDueDate)}</p>
                    </div>
                    {d.status === "OPEN" ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          void mutate(
                            "/api/v1/branch/operations",
                            {
                              method: "POST",
                              body: {
                                action: "RESOLVE_DISPUTE",
                                disputeId: d.id,
                                status: "RESOLVED",
                                resolutionNote: "Resolved at branch servicing desk.",
                              },
                            },
                            "Dispute resolved",
                          )
                        }
                      >
                        Resolve
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Loan applications" subtitle="Branch lending pipeline" />
          <CardBody>
            {data.loans.length === 0 ? (
              <PortalEmptyState title="No loan applications" description="Submitted loan applications will appear here." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                      <th className="py-2 pr-2">Loan No</th>
                      <th className="py-2 pr-2">Applicant</th>
                      <th className="py-2 pr-2 text-right">Principal</th>
                      <th className="py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {data.loans.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2.5 pr-2 font-mono font-semibold text-ink">{l.loanNo}</td>
                        <td className="py-2.5 pr-2 text-muted">{l.customerName}</td>
                        <td className="tabular py-2.5 pr-2 text-right font-semibold text-ink">{formatINR(l.principalPaise)}</td>
                        <td className="py-2.5 text-right"><StatusBadge status={l.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Cheque book requests" subtitle="Branch dispatch queue" />
          <CardBody>
            {data.chequeBooks.length === 0 ? (
              <PortalEmptyState title="No cheque requests" description="Customer cheque book requests will appear here." />
            ) : (
              <ul className="space-y-2.5">
                {data.chequeBooks.map((b) => (
                  <li key={b.id} className="flex items-center justify-between border-b border-line/60 pb-2 last:border-0 last:pb-0">
                    <div>
                      <p className="font-mono text-xs font-semibold text-ink">Serials {b.startSerial} – {b.endSerial}</p>
                      <p className="text-[11px] text-muted">{formatDateTime(b.requestedAt)}</p>
                    </div>
                    <StatusBadge status={b.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
