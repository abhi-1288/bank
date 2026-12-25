"use client";

import { CheckCircle2, RefreshCw } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime, formatINR } from "@/lib/format";

interface BranchOperationsPayload {
  kycQueue: Array<{ id: string; customerNo: string; fullName: string; status: string; createdAt: string }>;
  disputes: Array<{ id: string; caseRef: string; category: string; subject: string; status: string; slaDueDate: string }>;
  approvals: Array<{ id: string; title: string; actionType: string; makerName: string; status: string; amountPaise: number | null; createdAt: string }>;
  loans: Array<{ id: string; loanNo: string; productName: string; principalPaise: number; emiPaise: number; status: string; customerName: string }>;
  chequeBooks: Array<{ id: string; startSerial: number; endSerial: number; status: string; requestedAt: string }>;
}

export function BranchOperationsConsole() {
  const { data, loading, refreshing, error, refresh, mutate } = usePortalData<BranchOperationsPayload>(
    "/api/v1/branch/operations",
  );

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
