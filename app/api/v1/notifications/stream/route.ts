import { NextRequest } from "next/server";
import { getRequestSession, type Session } from "@/lib/auth/session";
import { BranchScopeError, requireBranchScope } from "@/lib/banking/branch-scope";
import { withTenant } from "@/lib/db/pool";
import type { LiveNotification, LiveNotificationSnapshot } from "@/lib/notifications/types";

const EMPTY_SNAPSHOT: LiveNotificationSnapshot = {
  counts: { approvals: 0, kyc: 0, serviceRequests: 0 },
  notifications: [],
  generatedAt: new Date(0).toISOString(),
};

function approvalHref(portal: Session["portal"]) {
  if (portal === "BRANCH") return "/branch/approvals";
  if (portal === "HEAD_OFFICE") return "/head-office/approvals";
  if (portal === "BANK_ADMIN") return "/bank-admin/approvals";
  return "/platform";
}

function kycHref(portal: Session["portal"]) {
  if (portal === "BRANCH") return "/branch/kyc";
  if (portal === "BANK_ADMIN") return "/bank-admin/customers";
  if (portal === "HEAD_OFFICE") return "/head-office/compliance";
  return "/platform";
}

function serviceHref(portal: Session["portal"]) {
  if (portal === "BRANCH") return "/branch/service-requests";
  if (portal === "HEAD_OFFICE") return "/head-office/compliance";
  return "/bank-admin/customers";
}

function toIso(value: Date | string | null): string {
  if (value instanceof Date) return value.toISOString();
  return value ? String(value) : new Date(0).toISOString();
}

async function loadSnapshot(session: Session): Promise<LiveNotificationSnapshot> {
  if (!session.tenantId) return { ...EMPTY_SNAPSHOT, generatedAt: new Date().toISOString() };
  const tenantId = session.tenantId;
  const portal = session.portal;

  return withTenant(tenantId, async (client) => {
    let scopeBranchId: string | null = null;
    try {
      scopeBranchId = await requireBranchScope(client, session);
    } catch (error) {
      if (error instanceof BranchScopeError) return { ...EMPTY_SNAPSHOT, generatedAt: new Date().toISOString() };
      throw error;
    }

    const [approvalsCount, approvalsRows, kycCount, kycRows, serviceCount, serviceRows, storedRows] =
      await Promise.all([
        client.query<{ c: string }>(
          `SELECT count(*)::text AS c FROM public.approval_requests
            WHERE tenant_id = $1 AND status = 'PENDING' AND ($2::uuid IS NULL OR branch_id = $2)`,
          [tenantId, scopeBranchId],
        ),
        client.query<{
          id: string;
          title: string;
          action_type: string;
          maker_name: string;
          branch_name: string | null;
          created_at: Date;
          is_overdue: boolean;
        }>(
          `SELECT ar.id, ar.title, ar.action_type, ar.maker_name, b.name AS branch_name, ar.created_at,
                  (now() > ar.created_at + make_interval(hours => ar.sla_hours)) AS is_overdue
             FROM public.approval_requests ar
             LEFT JOIN banking.branches b ON b.branch_id = ar.branch_id AND b.tenant_id = ar.tenant_id
            WHERE ar.tenant_id = $1 AND ar.status = 'PENDING' AND ($2::uuid IS NULL OR ar.branch_id = $2)
            ORDER BY ar.created_at DESC LIMIT 10`,
          [tenantId, scopeBranchId],
        ),
        client.query<{ c: string }>(
          `SELECT count(*)::text AS c FROM banking.customers
            WHERE tenant_id = $1 AND kyc_status IN ('PENDING', 'SUBMITTED')
              AND ($2::uuid IS NULL OR primary_branch_id = $2)`,
          [tenantId, scopeBranchId],
        ),
        client.query<{ customer_id: string; full_name: string; kyc_status: string; created_at: Date }>(
          `SELECT customer_id, full_name, kyc_status, created_at
             FROM banking.customers
            WHERE tenant_id = $1 AND kyc_status IN ('PENDING', 'SUBMITTED')
              AND ($2::uuid IS NULL OR primary_branch_id = $2)
            ORDER BY created_at DESC LIMIT 10`,
          [tenantId, scopeBranchId],
        ),
        client.query<{ c: string }>(
          `SELECT count(*)::text AS c FROM banking.service_requests
            WHERE tenant_id = $1 AND status IN ('OPEN', 'PENDING_VERIFICATION', 'VERIFIED', 'IN_PROGRESS')
              AND ($2::uuid IS NULL OR branch_id = $2)`,
          [tenantId, scopeBranchId],
        ),
        client.query<{
          request_id: string;
          subject: string;
          category: string;
          priority: string;
          status: string;
          created_at: Date;
        }>(
          `SELECT request_id, subject, category, priority, status, created_at
             FROM banking.service_requests
            WHERE tenant_id = $1 AND status IN ('OPEN', 'PENDING_VERIFICATION', 'VERIFIED', 'IN_PROGRESS')
              AND ($2::uuid IS NULL OR branch_id = $2)
            ORDER BY created_at DESC LIMIT 10`,
          [tenantId, scopeBranchId],
        ),
        client.query<{ id: string; title: string; body: string; channel: string; created_at: Date }>(
          `SELECT id, title, body, channel, created_at
             FROM public.notifications
            WHERE tenant_id = $1 AND read = false AND ($2::text IS NULL OR user_id = $2 OR user_id = '*')
            ORDER BY created_at DESC LIMIT 20`,
          [tenantId, session.userId ?? null],
        ),
      ]);

    const notifications: LiveNotification[] = [];
    for (const r of approvalsRows.rows) {
      notifications.push({
        id: `approval:${r.id}`,
        title: `Approval pending: ${r.title}`,
        body: `${r.action_type} · Maker: ${r.maker_name}${r.branch_name ? ` · ${r.branch_name}` : ""}`,
        category: "APPROVAL",
        href: approvalHref(portal),
        severity: r.is_overdue ? "danger" : "warning",
        createdAt: toIso(r.created_at),
      });
    }
    for (const r of kycRows.rows) {
      notifications.push({
        id: `kyc:${r.customer_id}`,
        title: `KYC verification pending: ${r.full_name}`,
        body: `Status ${r.kyc_status} · Customer onboarding awaits review`,
        category: "KYC",
        href: kycHref(portal),
        severity: "info",
        createdAt: toIso(r.created_at),
      });
    }
    for (const r of serviceRows.rows) {
      notifications.push({
        id: `service:${r.request_id}`,
        title: `Service request: ${r.subject}`,
        body: `${r.category} · ${r.priority} · ${r.status}`,
        category: "SERVICE_REQUEST",
        href: serviceHref(portal),
        severity: r.priority === "URGENT" || r.priority === "HIGH" ? "warning" : "info",
        createdAt: toIso(r.created_at),
      });
    }
    for (const r of storedRows.rows) {
      notifications.push({
        id: `db:${r.id}`,
        title: r.title,
        body: r.body,
        category: "SYSTEM",
        href: `${portal === "PLATFORM" ? "/platform" : `/${portal.toLowerCase().replace("_", "-")}`}/notifications`,
        severity: "info",
        createdAt: toIso(r.created_at),
      });
    }

    notifications.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return {
      counts: {
        approvals: Number(approvalsCount.rows[0]?.c ?? 0),
        kyc: Number(kycCount.rows[0]?.c ?? 0),
        serviceRequests: Number(serviceCount.rows[0]?.c ?? 0),
      },
      notifications: notifications.slice(0, 30),
      generatedAt: new Date().toISOString(),
    };
  });
}

export async function GET(request: NextRequest) {
  const session = await getRequestSession(request);
  if (!session) {
    return Response.json({ error: { code: "UNAUTHENTICATED", message: "Authentication required." } }, { status: 401 });
  }

  const encoder = new TextEncoder();
  let closeStream: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      let lastPayload = "";
      const enqueue = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };
      const send = (event: string, data: unknown) => {
        if (closed) return;
        enqueue(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };
      const poll = async (event: "snapshot" | "update") => {
        if (closed) return;
        try {
          const snapshot = await loadSnapshot(session);
          const signature = JSON.stringify({ counts: snapshot.counts, notifications: snapshot.notifications });
          if (signature !== lastPayload) {
            lastPayload = signature;
            send(event, snapshot);
          }
        } catch (error) {
          console.error("[notifications/stream] snapshot failed:", error);
        }
      };

      await poll("snapshot");
      const pollTimer = setInterval(() => void poll("update"), 5000);
      const keepAliveTimer = setInterval(() => {
        if (!closed) enqueue(`: keepalive ${Date.now()}\n\n`);
      }, 20000);

      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(pollTimer);
        clearInterval(keepAliveTimer);
        request.signal.removeEventListener("abort", close);
        try {
          controller.close();
        } catch {
          // already closed
        }
      };
      closeStream = close;
      request.signal.addEventListener("abort", close, { once: true });
    },
    cancel() {
      closeStream?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
