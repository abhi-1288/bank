import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";

interface RoleRow {
  code: string;
  name: string;
  scope: string;
  permissions: string[];
}

export function AccessControl({ roles }: { roles: RoleRow[] }) {
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-warning/25 bg-warning/10 px-4 py-3 text-sm text-ink">
        <strong>Phase A (read-only) / Phase C (role editing).</strong> Roles and effective permissions below are loaded from the bank&apos;s
        PostgreSQL RBAC tables. Creating or editing custom roles is scheduled for Phase C.
      </div>
      {roles.map((role) => (
        <Card key={role.code}>
          <CardHeader title={`${role.name} (${role.code})`} subtitle={`${role.scope} · ${role.permissions.length} permissions`} action={<StatusBadge status="LIVE" />} />
          <CardBody>
            {role.permissions.length === 0 ? (
              <p className="text-sm text-muted">No permissions assigned to this role.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {role.permissions.map((p) => (
                  <span key={p} className="rounded-md border border-line bg-surface2/60 px-2 py-1 font-mono text-[11px] text-ink">{p}</span>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      ))}
    </div>
  );
}
