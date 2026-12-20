"use client";

import Link from "next/link";
import { Building2, ShieldCheck, Server, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { formatDateTime } from "@/lib/format";
import type { AuditRecord, BankAdminRecord, BankTenant } from "@/lib/bank-engine/types";

interface PlatformPayload {
  banks: BankTenant[];
  bankAdmins: BankAdminRecord[];
  auditLogs: AuditRecord[];
  stats: {
    totalBanks: number;
    activeBanks: number;
    sharedInfra: number;
    dedicatedInfra: number;
    pendingAdmins: number;
  };
}

export function PlatformConsole() {
  const { data, loading } = useSandboxData<PlatformPayload>();

  if (loading || !data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="panel h-24 animate-pulse bg-surface2/60" />
        ))}
      </div>
    );
  }

  const infraData = [
    { name: "Shared RLS", count: data.stats.sharedInfra },
    { name: "Dedicated PG", count: data.stats.dedicatedInfra },
    { name: "Active Banks", count: data.stats.activeBanks },
    { name: "Pending Admins", count: data.stats.pendingAdmins },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Tenant Banks"
          value={data.stats.totalBanks}
          hint="Provisioned institutions"
          icon={<Building2 className="size-4" />}
        />
        <StatCard
          label="Active Tenants"
          value={data.stats.activeBanks}
          tone="success"
          hint="Serving live portals"
          icon={<ShieldCheck className="size-4" />}
        />
        <StatCard
          label="Dedicated Postgres"
          value={data.stats.dedicatedInfra}
          hint="Isolated clusters"
          icon={<Server className="size-4" />}
        />
        <StatCard
          label="Bank Admins"
          value={data.bankAdmins.length}
          tone="warning"
          hint={`${data.stats.pendingAdmins} pending invite`}
          icon={<Users className="size-4" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Tenant registry"
            subtitle="Platform administrators cannot view customer balances or private financial records"
            action={
              <Link href="/platform/tenants">
                <Button variant="secondary" size="sm">Manage tenants</Button>
              </Link>
            }
          />
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  <th className="px-5 py-3 font-medium">Code</th>
                  <th className="px-5 py-3 font-medium">Bank Name</th>
                  <th className="px-5 py-3 font-medium">IFSC Prefix</th>
                  <th className="px-5 py-3 font-medium">Infrastructure</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.banks.map((b) => (
                  <tr key={b.id} className="border-b border-line/70 last:border-0 hover:bg-surface2/40">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-ink">{b.code}</td>
                    <td className="px-5 py-3 text-ink">{b.displayName}</td>
                    <td className="px-5 py-3 font-mono text-xs text-muted">{b.ifscPrefix}0</td>
                    <td className="px-5 py-3 text-xs text-muted">
                      {b.infraMode === "SHARED_RLS" ? "Shared RLS" : "Dedicated DB"}
                    </td>
                    <td className="px-5 py-3"><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Infrastructure posture" subtitle="Provisioning distribution" />
          <CardBody className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={infraData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <Tooltip
                  contentStyle={{
                    background: "var(--surface)",
                    borderColor: "var(--line)",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#0f3d6e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Platform audit trail" subtitle="Control-plane events only" />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-medium">Action</th>
                <th className="px-5 py-3 font-medium">Resource</th>
                <th className="px-5 py-3 font-medium">Actor</th>
                <th className="px-5 py-3 font-medium">Outcome</th>
                <th className="px-5 py-3 font-medium">Time</th>
              </tr>
            </thead>
            <tbody>
              {data.auditLogs.slice(0, 8).map((a) => (
                <tr key={a.id} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-3 font-mono text-xs text-ink">{a.action}</td>
                  <td className="px-5 py-3 font-mono text-xs text-muted">{a.resourceId}</td>
                  <td className="px-5 py-3 text-xs text-ink">{a.actorName}</td>
                  <td className="px-5 py-3"><StatusBadge status={a.outcome} /></td>
                  <td className="px-5 py-3 tabular text-xs text-muted">{formatDateTime(a.timestamp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
