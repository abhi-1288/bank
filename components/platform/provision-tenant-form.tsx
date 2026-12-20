"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/feedback";

export function ProvisionTenantForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tenantCode, setTenantCode] = useState("");
  const [legalName, setLegalName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const response = await fetch("/api/v1/platform/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantCode, legalName, displayName, defaultCurrency: "INR", timezone: "Asia/Kolkata" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.detail ?? data.title ?? "Provisioning failed.");
        return;
      }
      setMessage(`${data.tenant.tenant_code} provisioned with baseline RBAC roles.`);
      setTenantCode("");
      setLegalName("");
      setDisplayName("");
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Button size="sm" onClick={() => setOpen((value) => !value)}>
        <Plus className="size-4" aria-hidden /> Provision tenant
      </Button>
      {open ? (
        <form onSubmit={submit} className="panel mt-4 grid gap-4 p-5 sm:grid-cols-3">
          <Field label="Tenant code" htmlFor="newTenantCode">
            <Input id="newTenantCode" value={tenantCode} onChange={(e) => setTenantCode(e.target.value.toUpperCase())} placeholder="SYNTHB" required minLength={2} maxLength={16} />
          </Field>
          <Field label="Legal name" htmlFor="newLegalName">
            <Input id="newLegalName" value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="Synthetic Bank B" required />
          </Field>
          <Field label="Display name" htmlFor="newDisplayName">
            <Input id="newDisplayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Synthetic Bank" required />
          </Field>
          <div className="sm:col-span-3">
            {error ? <Alert tone="danger" title="Provisioning failed">{error}</Alert> : null}
            {message ? <Alert tone="success" title="Tenant provisioned">{message}</Alert> : null}
            <Button type="submit" size="sm" className="mt-3" disabled={loading}>
              {loading ? "Provisioning…" : "Create tenant"}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
