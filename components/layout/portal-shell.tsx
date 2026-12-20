import "server-only";
import { requirePagePermission } from "@/lib/auth/access";
import { DashboardShell, type ShellUser } from "@/components/layout/dashboard-shell";
import type { Portal } from "@/lib/rbac/permissions";

export async function PortalShell({
  portal,
  permission,
  title,
  subtitle,
  actions,
  children,
}: {
  portal: Portal;
  permission: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { session, permissions } = await requirePagePermission(permission);
  const user: ShellUser = {
    displayName: session.displayName,
    email: session.email,
    tenantName: session.tenantName ?? "Platform control plane",
    tenantCode: session.tenantCode,
    roleCodes: session.roleCodes,
  };
  return (
    <DashboardShell
      portal={portal}
      user={user}
      permissions={permissions}
      title={title}
      subtitle={subtitle}
      actions={actions}
    >
      {children}
    </DashboardShell>
  );
}
