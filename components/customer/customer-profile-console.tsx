"use client";

import { RefreshCw, ShieldCheck, User } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";

interface ProfilePayload {
  profile: {
    id: string;
    customerNo: string;
    fullName: string;
    customerType: string;
    status: string;
    email: string | null;
    mobile: string | null;
    branchName: string | null;
    branchIfsc: string | null;
    createdAt: string;
  } | null;
  disputes: Array<{
    id: string;
    caseRef: string;
    category: string;
    subject: string;
    status: string;
    createdAt: string;
  }>;
  activeSessions: Array<{
    id: string;
    createdAt: string;
    lastSeenAt: string;
    expiresAt: string;
  }>;
}

export function CustomerProfileConsole() {
  const { data, loading, refreshing, error, refresh } = usePortalData<ProfilePayload>("/api/v1/customer/profile");

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={5} />;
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
          title="KYC & customer profile"
          subtitle="Verified customer master record from PostgreSQL"
          action={
            <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
            </Button>
          }
        />
        <CardBody>
          {!data.profile ? (
            <PortalEmptyState title="Profile not found" description="Your login account is not yet mapped to a customer KYC record." />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-line p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Full Name</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <User className="size-4 text-brand" /> {data.profile.fullName}
                </p>
              </div>
              <div className="rounded-xl border border-line p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Customer No (CIF)</p>
                <p className="mt-1 font-mono text-sm font-semibold text-ink">{data.profile.customerNo}</p>
              </div>
              <div className="rounded-xl border border-line p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">KYC Status</p>
                <div className="mt-1"><StatusBadge status={data.profile.status} /></div>
              </div>
              <div className="rounded-xl border border-line p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Email</p>
                <p className="mt-1 text-sm text-ink">{data.profile.email ?? "—"}</p>
              </div>
              <div className="rounded-xl border border-line p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Mobile</p>
                <p className="mt-1 text-sm text-ink">{data.profile.mobile ?? "—"}</p>
              </div>
              <div className="rounded-xl border border-line p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Home Branch & IFSC</p>
                <p className="mt-1 text-sm text-ink">{data.profile.branchName ?? "—"}</p>
                {data.profile.branchIfsc ? <p className="font-mono text-[11px] text-muted">{data.profile.branchIfsc}</p> : null}
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Active device sessions" subtitle="Server-side revocable PostgreSQL sessions" />
          <CardBody>
            {data.activeSessions.length === 0 ? (
              <PortalEmptyState title="No active sessions returned" description="Session records will appear here when present." />
            ) : (
              <ul className="space-y-2.5">
                {data.activeSessions.map((s) => (
                  <li key={s.id} className="flex items-center justify-between rounded-xl border border-line p-3 text-xs">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="size-4 text-emerald-600" />
                      <div>
                        <p className="font-mono font-semibold text-ink">{s.id.slice(0, 14)}…</p>
                        <p className="text-[11px] text-muted">Last active {formatDateTime(s.lastSeenAt)}</p>
                      </div>
                    </div>
                    <span className="text-[11px] text-muted">Exp {formatDateTime(s.expiresAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Disputes & tickets" subtitle="Your raised servicing requests" />
          <CardBody>
            {data.disputes.length === 0 ? (
              <PortalEmptyState title="No disputes raised" description="Any disputes you submit will be tracked here." />
            ) : (
              <ul className="space-y-2.5">
                {data.disputes.map((d) => (
                  <li key={d.id} className="flex items-start justify-between rounded-xl border border-line p-3 text-xs">
                    <div>
                      <p className="font-mono font-semibold text-ink">{d.caseRef}</p>
                      <p className="text-ink">{d.subject}</p>
                      <p className="text-[11px] text-muted">{d.category} · {formatDateTime(d.createdAt)}</p>
                    </div>
                    <StatusBadge status={d.status} />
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
