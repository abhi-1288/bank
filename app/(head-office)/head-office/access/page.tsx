export const instant = false;

import { ShieldCheck } from "lucide-react";
import { PortalShell } from "@/components/layout/portal-shell";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { PERMISSION_CATALOG, ROLE_TEMPLATES, SELF_APPROVAL_RESTRICTED } from "@/lib/rbac/permissions";

export default async function AccessControlPage() {
  return (
    <PortalShell
      portal="HEAD_OFFICE"
      permission="tenant.role.read"
      title="Access control"
      subtitle="Role templates, data scopes, maker-checker restrictions, and permission catalogue"
    >
      <div className="space-y-6">
        <Alert tone="info" title="Deny by default">
          Designation does not grant permission. Access comes only from active roles, their assigned permissions, and strict data scope boundaries.
        </Alert>
        <Card>
          <CardHeader title="Role templates" subtitle="Covers Bank Admin, Head Office, Branch, and Customer portals" />
          <CardBody className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Object.entries(ROLE_TEMPLATES)
              .filter(([, template]) => template.scope !== "PLATFORM")
              .map(([code, template]) => (
                <div key={code} className="rounded-xl border border-line bg-surface2/50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">{template.name}</p>
                    <Badge tone="brand">{template.scope.replace("_", " ")}</Badge>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-muted">{code}</p>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted">
                    <span>{template.permissions.length} permissions</span>
                    <span className="font-mono text-[10px]">Scope: {template.defaultDataScope}</span>
                  </div>
                </div>
              ))}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Maker-checker restricted actions" subtitle="Self-approval is blocked on the server for these actions" />
          <CardBody className="flex flex-wrap gap-2">
            {[...SELF_APPROVAL_RESTRICTED].map((action) => (
              <span
                key={action}
                className="rounded-md border border-line bg-surface2 px-2.5 py-1 font-mono text-[11px] text-ink"
              >
                {action}
              </span>
            ))}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Permission catalogue" subtitle={`${Object.keys(PERMISSION_CATALOG).length} atomic capabilities`} />
          <CardBody className="flex flex-wrap gap-2">
            {Object.entries(PERMISSION_CATALOG).map(([code, description]) => (
              <span
                key={code}
                title={description}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface2 px-2.5 py-1.5 text-[11px] text-muted"
              >
                <ShieldCheck className="size-3 text-brand" aria-hidden /> {code}
              </span>
            ))}
          </CardBody>
        </Card>
      </div>
    </PortalShell>
  );
}
