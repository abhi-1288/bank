"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LockKeyhole, Mail, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";

const PORTALS = [
  { value: "PLATFORM", label: "Platform Admin" },
  { value: "HEAD_OFFICE", label: "Head Office" },
  { value: "BRANCH", label: "Branch" },
  { value: "CUSTOMER", label: "Customer" },
] as const;

const REDIRECTS: Record<string, string> = {
  PLATFORM: "/platform",
  HEAD_OFFICE: "/head-office",
  BRANCH: "/branch",
  CUSTOMER: "/customer",
};

export function LoginForm({ defaultTenantCode }: { defaultTenantCode?: string }) {
  const router = useRouter();
  const [portal, setPortal] = useState<string>("HEAD_OFFICE");
  const [tenantCode, setTenantCode] = useState(defaultTenantCode ?? "");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showSignup, setShowSignup] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch(`/api/v1/auth/${showSignup ? "signup" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portal,
          email,
          password,
          ...(portal === "PLATFORM" ? {} : { tenantCode: tenantCode.trim().toUpperCase() }),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.detail ?? data.title ?? "Sign in failed. Check your details and try again.");
        return;
      }
      router.push(data.redirectTo ?? REDIRECTS[portal] ?? "/");
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {error ? (
        <Alert tone="danger" title="Sign in failed">
          {error}
        </Alert>
      ) : null}
      <Field label="Portal" htmlFor="portal">
        <Select id="portal" value={portal} onChange={(event) => setPortal(event.target.value)}>
          {PORTALS.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </Select>
      </Field>
      {portal !== "PLATFORM" ? (
        <Field label="Bank tenant code" htmlFor="tenantCode" hint="Example: SYNTHA (synthetic development tenant)">
          <Input
            id="tenantCode"
            value={tenantCode}
            onChange={(event) => setTenantCode(event.target.value)}
            placeholder="SYNTHA"
            autoComplete="organization"
            required
          />
        </Field>
      ) : null}
      <Field label="Work email" htmlFor="email">
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
          <Input
            id="email"
            type="email"
            className="pl-10"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@synthetic.example.invalid"
            autoComplete="username"
            required
          />
        </div>
      </Field>
      <Field label="Password" htmlFor="password">
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
          <Input
            id="password"
            type="password"
            className="pl-10"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            minLength={8}
            required
          />
        </div>
      </Field>
      {showSignup ? (
        <div className="mt-3 pt-3 border-t border-line text-center">
          <p className="text-xs text-muted">Don't have an account?</p>
          <Button
            type="submit"
            size="sm"
            onClick={() => setShowSignup((v) => !v)}
            className={cn("w-full justify-center", "bg-surface2 text-ink border border-line hover:bg-surface")}
          >
            Create account
          </Button>
        </div>
      ) : null}
      <Button type="submit" size="lg" className={cn("w-full")} disabled={loading}>
        {loading ? "Signing in…" : "Sign in"}
        {!loading ? <ArrowRight className="size-4" aria-hidden /> : null}
      </Button>
      <p className="text-center text-[11px] leading-relaxed text-muted">
        Development environment only. Use clearly labeled synthetic identities. No real customer data.
      </p>
    </form>
  );
}