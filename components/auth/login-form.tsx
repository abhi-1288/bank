"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Eye, EyeOff, Hash, KeyRound, LockKeyhole, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";

const STAFF_PORTALS = [
  { value: "BANK_ADMIN", label: "Bank Admin / Owner" },
  { value: "HEAD_OFFICE", label: "Head Office Official" },
  { value: "BRANCH", label: "Branch Employee / Teller" },
  { value: "PLATFORM", label: "Platform Admin" },
] as const;

const REDIRECTS: Record<string, string> = {
  PLATFORM: "/platform",
  BANK_ADMIN: "/bank-admin",
  HEAD_OFFICE: "/head-office",
  BRANCH: "/branch",
  CUSTOMER: "/customer",
};

interface BranchOption {
  id: string;
  name: string;
  branchCode: string;
  city: string;
}

export function LoginForm({
  audience,
  defaultTenantCode,
}: {
  audience: "customer" | "staff";
  defaultTenantCode?: string;
}) {
  const router = useRouter();
  const [portal, setPortal] = useState<string>(audience === "customer" ? "CUSTOMER" : "BANK_ADMIN");
  const [bankCode, setBankCode] = useState(defaultTenantCode ?? "");
  const [bankName, setBankName] = useState<string | null>(null);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [branchId, setBranchId] = useState("");
  const [branchLookupState, setBranchLookupState] = useState<"idle" | "loading" | "found" | "not_found">("idle");
  const [bankSecretCode, setBankSecretCode] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [accountNumber, setAccountNumber] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const needsBank = portal !== "PLATFORM";
  const isCustomer = audience === "customer";

  useEffect(() => {
    if (!needsBank) return;
    const code = bankCode.trim().toUpperCase();
    if (code.length < 3) {
      queueMicrotask(() => {
        setBankName(null);
        setBranches([]);
        setBranchId("");
        setBranchLookupState("idle");
      });
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setBranchLookupState("loading");
      try {
        const res = await fetch(`/api/v1/auth/banks/${encodeURIComponent(code)}/branches`, { cache: "no-store" });
        if (cancelled) return;
        if (!res.ok) {
          setBankName(null);
          setBranches([]);
          setBranchId("");
          setBranchLookupState("not_found");
          return;
        }
        const json = (await res.json()) as { displayName: string; branches: BranchOption[] };
        if (cancelled) return;
        setBankName(json.displayName);
        setBranches(json.branches);
        setBranchId((prev) => (json.branches.some((b) => b.id === prev) ? prev : json.branches[0]?.id ?? ""));
        setBranchLookupState("found");
      } catch {
        if (!cancelled) setBranchLookupState("idle");
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [bankCode, needsBank]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portal,
          ...(isCustomer ? { accountNumber: accountNumber.trim() } : { identifier: identifier.trim() }),
          password,
          ...(needsBank
            ? {
                tenantCode: bankCode.trim().toUpperCase(),
                branchId: branchId || undefined,
                bankSecretCode: bankSecretCode.trim(),
              }
            : {}),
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
    <form onSubmit={submit} className="space-y-4">
      {error ? (
        <Alert tone="danger" title="Sign in failed">
          {error}
        </Alert>
      ) : null}

      {audience === "staff" ? (
        <Field label="Portal" htmlFor="portal">
          <Select id="portal" value={portal} onChange={(event) => setPortal(event.target.value)}>
            {STAFF_PORTALS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      {needsBank ? (
        <>
          <Field
            label="Bank Code"
            htmlFor="bankCode"
            hint={
              branchLookupState === "loading"
                ? "Looking up bank branches…"
                : branchLookupState === "found" && bankName
                  ? `Bank found: ${bankName}`
                  : branchLookupState === "not_found"
                    ? "No bank found with this code yet. Create one via Sign up."
                    : "Enter the bank code chosen during Bank Setup (e.g. APEX)."
            }
          >
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
              <Input
                id="bankCode"
                value={bankCode}
                onChange={(event) => setBankCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12))}
                placeholder="Enter your bank code"
                className="pl-10 font-mono uppercase"
                autoComplete="organization"
                required
              />
            </div>
          </Field>

          <Field label="Branch Name" htmlFor="branchId">
            <Select
              id="branchId"
              value={branchId}
              onChange={(event) => setBranchId(event.target.value)}
              disabled={branches.length === 0}
              required={branches.length > 0}
            >
              {branches.length === 0 ? (
                <option value="">
                  {branchLookupState === "loading" ? "Loading branches…" : "Enter a valid bank code first"}
                </option>
              ) : (
                branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.branchCode}) — {b.city}
                  </option>
                ))
              )}
            </Select>
          </Field>

          <Field label="Bank Secret Code" htmlFor="bankSecretCode" hint="Private bank-only code set by the Bank Owner.">
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
              <Input
                id="bankSecretCode"
                type={showSecret ? "text" : "password"}
                value={bankSecretCode}
                onChange={(event) => setBankSecretCode(event.target.value)}
                placeholder="Enter bank secret code"
                className="pl-10 pr-10 font-mono"
                required
              />
              <button
                type="button"
                onClick={() => setShowSecret((s) => !s)}
                className="absolute right-3 top-3 text-muted hover:text-ink"
                aria-label={showSecret ? "Hide bank secret code" : "Show bank secret code"}
              >
                {showSecret ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </Field>
        </>
      ) : null}

      {isCustomer ? (
        <Field
          label="Account Number"
          htmlFor="accountNumber"
          hint="Your first / primary account number issued by your branch."
        >
          <div className="relative">
            <Hash className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
            <Input
              id="accountNumber"
              type="text"
              className="pl-10 font-mono"
              value={accountNumber}
              onChange={(event) => setAccountNumber(event.target.value.replace(/\s+/g, ""))}
              placeholder="e.g. 0010100000001"
              autoComplete="username"
              required
            />
          </div>
        </Field>
      ) : (
        <Field label="Email or Mobile Number" htmlFor="identifier">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
            <Input
              id="identifier"
              type="text"
              className="pl-10"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="name@example.com or 9876543210"
              autoComplete="username"
              required
            />
          </div>
        </Field>
      )}

      <Field
        label="Password"
        htmlFor="password"
        hint={isCustomer ? "Password set by your branch employee during onboarding." : undefined}
      >
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            className="pl-10 pr-10"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={isCustomer ? "Enter your account password" : "Enter your password"}
            autoComplete="current-password"
            minLength={8}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            className="absolute right-3 top-3 text-muted hover:text-ink"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </Field>

      <Button type="submit" size="lg" className={cn("w-full")} disabled={loading}>
        {loading ? "Signing in…" : "Sign in"}
        {!loading ? <ArrowRight className="size-4" aria-hidden /> : null}
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-muted">
        <Link
          href={audience === "customer" ? "/login/staff" : "/login/customer"}
          className="font-semibold text-brand hover:underline"
        >
          {audience === "customer" ? "Bank Officials Login →" : "Customer Banking Login →"}
        </Link>
        {audience === "staff" ? (
          <Link href="/signup" className="font-semibold text-ink hover:underline">
            Register a new bank
          </Link>
        ) : (
          <Link href="/login" className="hover:underline">
            All login options
          </Link>
        )}
      </div>
    </form>
  );
}