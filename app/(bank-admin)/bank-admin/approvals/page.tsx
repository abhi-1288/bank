export const instant = false;

import { redirect } from "next/navigation";
import { loadPermissions, requirePageSession } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { PortalShell } from "@/components/layout/portal-shell";
import { apiFetch } from "@/lib/http/client";
import { ImplementationStatus } from "@/components/bank-admin/implementation-status";

export default async function BankAdminApprovalsPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  const tenantId = session.tenantId;
  const permissions = await loadPermissions(session);
  const approvals = await apiFetch<{ id: string; title: string; actionType: string; makerName: string | null; branchId: string | null; amountPaise: number | null; status: string; createdAt: string }[]>(`/api/v1/bank-admin/approvals`);
  const counts = await withTenant(tenantId, async (client) => {
    const res = await client.query<{ pending: string; approved: string; rejected: string }>(
      `SELECT
         count(*) FILTER (WHERE status = 'PENDING') AS pending,
         count(*) FILTER (WHERE status = 'APPROVED') AS approved,
         count(*) FILTER (WHERE status = 'REJECTED') AS rejected
       FROM public.approval_requests WHERE tenant_id = $1`,
      [tenantId],
    );
    return res.rows[0];
  });
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="tenant.workflow.manage"
      title="Approval Center"
      subtitle="Maker-checker decisions · Phase C"
    >
      <ImplementationStatus
        title="Maker-checker Approval Center"
        phase="Phase C"
        description="Approval decision screens, SLA tracking, and workflow rule editing are not implemented yet. The figures below are live PostgreSQL counts from public.approval_requests; no approve/reject controls are shown."
        capabilities={[
          "Configurable approval rules by action type, amount, and checker role",
          "Maker-checker approval and rejection queue with audit trail",
          "SLA monitoring and escalation for pending requests",
          "Workflow rule versioning and enable/disable controls",
        ]}
        metrics={[
          { label: "Pending requests", value: Number(counts.pending) },
          { label: "Approved", value: Number(counts.approved) },
          { label: "Rejected", value: Number(counts.rejected) },
        ]}
      />
      <div className="mt-5">
        <div className="rounded-xl border border-line bg-surface2/50 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Latest Approval Requests</p>
          <ul className="mt-2 space-y-1.5 text-xs">
            {approvals.length === 0 ? (
              <li className="text-sm text-muted">No pending approval requests.</li>
            ) : (
              approvals.map((a) => (
                <li key={a.id} className="border-b border-line/60 pb-1 last:border-0">
                  <p className="font-semibold text-ink">{a.title}</p>
                  <p className="text-muted">{a.actionType} · {a.makerName ?? "Unknown"} · {a.createdAt}</p>
                  <p className="text-[10px] text-muted">Branch: {a.branchId ?? "—"} · Amount: {a.amountPaise !== null ? a.amountPaise.toLocaleString() : "—"} paise</p>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </PortalShell>
  );
}
