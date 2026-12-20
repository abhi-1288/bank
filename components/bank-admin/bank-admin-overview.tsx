"use client";

import { useState } from "react";
import Link from "next/link";
import { Layers, Settings, ShieldCheck, Building2 } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import type { ApprovalWorkflowRule, BankingProduct, BankTenant, BranchRecord } from "@/lib/bank-engine/types";

interface Payload {
  tenant: BankTenant;
  branches: BranchRecord[];
  products: BankingProduct[];
  workflowRules: ApprovalWorkflowRule[];
}

export function BankAdminOverview() {
  const { data, loading, mutate } = useSandboxData<Payload>();
  const [displayName, setDisplayName] = useState("");
  const [logoText, setLogoText] = useState("");
  const [brandColor, setBrandColor] = useState("#0f3d6e");

  if (loading || !data) {
    return <div className="panel h-64 animate-pulse bg-surface2/60" />;
  }

  const activeProducts = data.products.filter((p) => p.status === "ACTIVE").length;

  async function saveBranding(e: React.FormEvent) {
    e.preventDefault();
    await mutate(
      "bank.updateBranding",
      {
        displayName: displayName || data?.tenant.displayName,
        logoText: logoText || data?.tenant.logoText,
        brandColor,
      },
      "Bank branding updated",
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Products"
          value={activeProducts}
          hint={`${data.products.length} catalog entries`}
          icon={<Layers className="size-4" />}
        />
        <StatCard
          label="Bank Code"
          value={data.tenant.code}
          hint={`IFSC prefix ${data.tenant.ifscPrefix}0`}
          icon={<Building2 className="size-4" />}
        />
        <StatCard
          label="Numbering Version"
          value={`v${data.tenant.numberingFormat.version}`}
          tone="success"
          hint={`${data.tenant.numberingFormat.sequenceDigits}-digit sequence`}
          icon={<Settings className="size-4" />}
        />
        <StatCard
          label="Workflow Rules"
          value={data.workflowRules.filter((w) => w.enabled).length}
          tone="warning"
          hint="Maker-checker enforced"
          icon={<ShieldCheck className="size-4" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Bank branding & identity" subtitle="Tenant-scoped profile visible inside your bank portals" />
          <CardBody>
            <form onSubmit={saveBranding} className="space-y-4">
              <Field label="Display name" htmlFor="bName">
                <Input
                  id="bName"
                  defaultValue={data.tenant.displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Short monogram / logo text" htmlFor="bLogo">
                  <Input
                    id="bLogo"
                    defaultValue={data.tenant.logoText}
                    maxLength={4}
                    onChange={(e) => setLogoText(e.target.value.toUpperCase())}
                  />
                </Field>
                <Field label="Primary accent hex" htmlFor="bColor">
                  <Input
                    id="bColor"
                    type="text"
                    defaultValue={data.tenant.brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                  />
                </Field>
              </div>
              <div className="flex items-center gap-3 pt-1">
                <Button type="submit" size="sm">Save branding</Button>
                <StatusBadge status={data.tenant.status} />
                <span className="text-xs text-muted">
                  Infra: {data.tenant.infraMode === "SHARED_RLS" ? "Shared RLS" : "Dedicated PG"}
                </span>
              </div>
            </form>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Bank configuration workspaces" subtitle="No code changes required to tune products or numbering" />
          <CardBody className="space-y-3">
            <Link
              href="/bank-admin/products"
              className="flex items-center justify-between rounded-xl border border-line bg-surface2/50 p-4 hover:border-brand/40"
            >
              <div>
                <p className="text-sm font-semibold text-ink">Banking Product Catalog</p>
                <p className="mt-0.5 text-xs text-muted">
                  Configure Deposit, Lending, Card, Locker, Forex &amp; Trade Finance products with versioning
                </p>
              </div>
              <Layers className="size-4 text-brand" aria-hidden />
            </Link>
            <Link
              href="/bank-admin/settings"
              className="flex items-center justify-between rounded-xl border border-line bg-surface2/50 p-4 hover:border-brand/40"
            >
              <div>
                <p className="text-sm font-semibold text-ink">Account Numbering &amp; Approval Rules</p>
                <p className="mt-0.5 text-xs text-muted">
                  Edit branch prefix + product code + sequence format and maker-checker SLA rules
                </p>
              </div>
              <Settings className="size-4 text-brand" aria-hidden />
            </Link>
            <div className="rounded-xl border border-line bg-surface2/50 p-4 text-xs space-y-1.5">
              <p className="font-semibold text-ink">Sign-in URLs for {data.tenant.displayName}</p>
              <p className="text-muted">
                Bank Code: <span className="font-mono font-semibold text-brand">{data.tenant.code}</span> · Contact:{" "}
                <span className="font-medium text-ink">{data.tenant.contactPhone || "—"}</span>
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link href="/login/customer" className="font-mono font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
                  /login/customer
                </Link>
                <Link href="/login/staff" className="font-mono font-semibold text-brand hover:underline">
                  /login/staff
                </Link>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
