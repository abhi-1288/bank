"use client";

import { useState } from "react";
import { Plus, UserPlus } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import type { BankAdminRecord, BankTenant } from "@/lib/bank-engine/types";

interface Payload {
  banks: BankTenant[];
  bankAdmins: BankAdminRecord[];
}

export function TenantsConsole() {
  const { data, loading, mutate } = useSandboxData<Payload>();
  const [showTenantForm, setShowTenantForm] = useState(false);
  const [showAdminForm, setShowAdminForm] = useState(false);

  const [code, setCode] = useState("");
  const [legalName, setLegalName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [ifscPrefix, setIfscPrefix] = useState("");
  const [infraMode, setInfraMode] = useState("SHARED_RLS");

  const [adminBankId, setAdminBankId] = useState("bank-syntha");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminMobile, setAdminMobile] = useState("");
  const [adminDesignation, setAdminDesignation] = useState("Chief Technology Officer");

  async function submitTenant(e: React.FormEvent) {
    e.preventDefault();
    const res = await mutate(
      "platform.provisionTenant",
      { code, legalName, displayName, ifscPrefix, infraMode },
      `Bank tenant ${code.toUpperCase()} provisioned`,
    );
    if (res.ok) {
      setCode("");
      setLegalName("");
      setDisplayName("");
      setIfscPrefix("");
      setShowTenantForm(false);
    }
  }

  async function submitAdmin(e: React.FormEvent) {
    e.preventDefault();
    const res = await mutate(
      "platform.provisionBankAdmin",
      {
        bankId: adminBankId,
        fullName: adminName,
        username: adminEmail.split("@")[0],
        email: adminEmail,
        mobile: adminMobile,
        designation: adminDesignation,
        mfaEnabled: true,
      },
      "Bank Administrator invitation created",
    );
    if (res.ok) {
      setAdminName("");
      setAdminEmail("");
      setAdminMobile("");
      setShowAdminForm(false);
    }
  }

  if (loading || !data) {
    return <div className="panel h-64 animate-pulse bg-surface2/60" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={() => setShowTenantForm((v) => !v)}>
          <Plus className="size-4" aria-hidden /> Provision bank tenant
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setShowAdminForm((v) => !v)}>
          <UserPlus className="size-4" aria-hidden /> Bootstrap bank admin
        </Button>
      </div>

      {showTenantForm ? (
        <Card>
          <CardHeader title="Provision new bank tenant" subtitle="Seeds isolated ledger, RBAC roles, and account numbering baseline" />
          <CardBody>
            <form onSubmit={submitTenant} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Bank code" htmlFor="bankCode">
                <Input id="bankCode" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="SYNTHC" required minLength={2} maxLength={16} />
              </Field>
              <Field label="Legal name" htmlFor="bankLegal">
                <Input id="bankLegal" value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="Western Synthetic Bank Ltd" required />
              </Field>
              <Field label="Display name" htmlFor="bankDisplay">
                <Input id="bankDisplay" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Western Synthetic Bank" required />
              </Field>
              <Field label="IFSC prefix (4 letters)" htmlFor="bankIfsc">
                <Input id="bankIfsc" value={ifscPrefix} onChange={(e) => setIfscPrefix(e.target.value.toUpperCase())} placeholder="WSYN" required maxLength={4} />
              </Field>
              <Field label="Infrastructure mode" htmlFor="infraMode">
                <Select id="infraMode" value={infraMode} onChange={(e) => setInfraMode(e.target.value)}>
                  <option value="SHARED_RLS">Shared Infrastructure (PostgreSQL RLS)</option>
                  <option value="DEDICATED_POSTGRES">Dedicated PostgreSQL Instance</option>
                </Select>
              </Field>
              <div className="flex items-end gap-2">
                <Button type="submit" size="md">Create tenant</Button>
                <Button type="button" variant="ghost" size="md" onClick={() => setShowTenantForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      {showAdminForm ? (
        <Card>
          <CardHeader title="Controlled Bank Administrator bootstrap" subtitle="Issues an MFA-enforced invitation token — no public signup" />
          <CardBody>
            <form onSubmit={submitAdmin} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Bank tenant" htmlFor="adminBank">
                <Select id="adminBank" value={adminBankId} onChange={(e) => setAdminBankId(e.target.value)}>
                  {data.banks.map((b) => (
                    <option key={b.id} value={b.id}>{b.displayName} ({b.code})</option>
                  ))}
                </Select>
              </Field>
              <Field label="Full name" htmlFor="adminName">
                <Input id="adminName" value={adminName} onChange={(e) => setAdminName(e.target.value)} required />
              </Field>
              <Field label="Official email" htmlFor="adminEmail">
                <Input id="adminEmail" type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} required />
              </Field>
              <Field label="Mobile" htmlFor="adminMobile">
                <Input id="adminMobile" value={adminMobile} onChange={(e) => setAdminMobile(e.target.value)} placeholder="98XXXXXXXX" required />
              </Field>
              <Field label="Designation" htmlFor="adminDesig">
                <Input id="adminDesig" value={adminDesignation} onChange={(e) => setAdminDesignation(e.target.value)} required />
              </Field>
              <div className="flex items-end gap-2">
                <Button type="submit" size="md">Send invite</Button>
                <Button type="button" variant="ghost" size="md" onClick={() => setShowAdminForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      <Card>
        <CardHeader title="Provisioned bank tenants" subtitle="Suspend or reactivate tenants with full audit logging" />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-medium">Code</th>
                <th className="px-5 py-3 font-medium">Legal Name</th>
                <th className="px-5 py-3 font-medium">IFSC Prefix</th>
                <th className="px-5 py-3 font-medium">Infra Mode</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {data.banks.map((b) => (
                <tr key={b.id} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-ink">{b.code}</td>
                  <td className="px-5 py-3 text-ink">{b.legalName}</td>
                  <td className="px-5 py-3 font-mono text-xs text-muted">{b.ifscPrefix}0</td>
                  <td className="px-5 py-3 text-xs text-muted">
                    {b.infraMode === "SHARED_RLS" ? "Shared RLS" : "Dedicated PG"}
                  </td>
                  <td className="px-5 py-3"><StatusBadge status={b.status} /></td>
                  <td className="px-5 py-3 text-right">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        mutate(
                          "platform.toggleTenantStatus",
                          { bankId: b.id, status: b.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" },
                          `Tenant ${b.code} ${b.status === "ACTIVE" ? "suspended" : "activated"}`,
                        )
                      }
                    >
                      {b.status === "ACTIVE" ? "Suspend" : "Activate"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Bank administrators" subtitle="MFA required for privileged bank admin accounts" />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Bank</th>
                <th className="px-5 py-3 font-medium">Designation</th>
                <th className="px-5 py-3 font-medium">MFA</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.bankAdmins.map((a) => {
                const bank = data.banks.find((b) => b.id === a.bankId);
                return (
                  <tr key={a.id} className="border-b border-line/70 last:border-0">
                    <td className="px-5 py-3 font-medium text-ink">{a.fullName}</td>
                    <td className="px-5 py-3 text-xs text-muted">{a.email}</td>
                    <td className="px-5 py-3 font-mono text-xs text-ink">{bank?.code ?? "—"}</td>
                    <td className="px-5 py-3 text-xs text-muted">{a.designation}</td>
                    <td className="px-5 py-3 text-xs text-success">{a.mfaEnabled ? "Required" : "Off"}</td>
                    <td className="px-5 py-3"><StatusBadge status={a.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
