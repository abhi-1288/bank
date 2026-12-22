"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, LockKeyhole, Mail, Phone, UserRound, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";
import { passwordPolicyResult, isStrongPassword, passwordPolicyProgress } from "@/lib/auth/password-policy";
import { describeApiError } from "@/lib/http/client-error";

export function SignupForm() {
  const router = useRouter();
  // Initialize contactMode on client only to avoid hydration mismatch
  const [contactMode, setContactMode] = useState<"email" | "mobile">("email");
  const [displayName, setDisplayName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRules = passwordPolicyResult(password);
  const requirements = [
    { label: "At least 10 characters", met: passwordRules[0].met },
    { label: "One lowercase letter", met: passwordRules[2].met },
    { label: "One uppercase letter", met: passwordRules[3].met },
    { label: "One number", met: passwordRules[4].met },
    { label: "One symbol", met: passwordRules[5].met },
  ];
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!isStrongPassword(password)) {
      setError("Password does not meet requirements. Please see the criteria below.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/v1/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          identifier: identifier.trim(),
          password,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(describeApiError(data, `Sign up failed (HTTP ${response.status}).`));
        return;
      }
      router.push(data.redirectTo ?? "/bank-admin/setup");
      router.refresh();
    } catch (cause) {
      setError(describeApiError(null, `Unable to reach the server: ${cause instanceof Error ? cause.message : String(cause)}`));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {error ? (
        <Alert tone="danger" title="Sign up failed">
          <span className="block whitespace-pre-wrap break-words font-mono text-xs">{error}</span>
        </Alert>
      ) : null}

      <Field label="Owner full name" htmlFor="displayName">
        <div className="relative">
          <UserRound className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
          <Input
            id="displayName"
            type="text"
            className="pl-10"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="e.g. Rajesh Kumar"
            autoComplete="name"
            minLength={2}
            maxLength={120}
            required
          />
        </div>
      </Field>

      <div className="space-y-2">
        <div className="flex items-center gap-1 rounded-lg bg-surface2 p-1 w-fit">
          <button
            type="button"
            onClick={() => {
              setContactMode("email");
              setIdentifier("");
            }}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
              contactMode === "email" ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            Use Email
          </button>
          <button
            type="button"
            onClick={() => {
              setContactMode("mobile");
              setIdentifier("");
            }}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
              contactMode === "mobile" ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            Use Mobile
          </button>
        </div>

        <Field
          label={contactMode === "email" ? "Email address" : "Mobile number"}
          htmlFor="identifier"
          hint={
            contactMode === "email"
              ? "You can sign in with this email after creating your bank."
              : "Enter a 10-digit mobile number (with optional +91 country code)."
          }
        >
          <div className="relative">
            {contactMode === "email" ? (
              <Mail className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
            ) : (
              <Phone className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
            )}
            <Input
              id="identifier"
              type={contactMode === "email" ? "email" : "tel"}
              className="pl-10"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder={contactMode === "email" ? "owner@yourbank.com" : "+91 9876543210"}
              autoComplete={contactMode === "email" ? "email" : "tel"}
              maxLength={254}
              required
            />
          </div>
        </Field>
      </div>

      <div className="border-t border-line pt-4" aria-live="polite">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-ink">Password requirements</h4>
          <span className="text-xs font-semibold text-muted">
            {requirements.filter((requirement) => requirement.met).length} of {requirements.length} met
          </span>
        </div>
        <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuenow={passwordPolicyProgress(password)} aria-valuemin={0} aria-valuemax={100}>
          <div
            className={cn("h-full rounded-full transition-all", isStrongPassword(password) ? "bg-emerald-500" : "bg-brand")}
            style={{ width: `${passwordPolicyProgress(password)}%` }}
          />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {requirements.map((requirement) => (
            <div
              key={requirement.label}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                requirement.met
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-red-200 bg-red-50 text-red-700",
              )}
            >
              {requirement.met ? <CheckCircle2 className="size-4 shrink-0" aria-hidden /> : <XCircle className="size-4 shrink-0" aria-hidden />}
              <span>{requirement.label}</span>
            </div>
          ))}
        </div>
      </div>

      <Field label="Password" htmlFor="password">
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
          <Input
            id="password"
            type="password"
            className="pl-10"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            maxLength={200}
            required
          />
        </div>
      </Field>

      <Field
        label="Confirm password"
        htmlFor="confirmPassword"
        hint={passwordsMismatch ? "Passwords do not match." : undefined}
      >
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
          <Input
            id="confirmPassword"
            type="password"
            className={cn("pl-10", passwordsMismatch && "border-red-400 focus:border-red-500 focus:ring-red-500")}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            maxLength={200}
            aria-invalid={passwordsMismatch}
            aria-describedby={passwordsMismatch ? "confirm-password-error" : undefined}
            required
          />
          {passwordsMismatch ? (
            <p id="confirm-password-error" className="mt-1.5 text-xs font-medium text-red-600" role="alert">
              Passwords do not match.
            </p>
          ) : null}
        </div>
      </Field>

      <Button type="submit" size="lg" className="w-full" disabled={loading}>
        {loading ? "Creating account…" : "Continue to Bank Setup"}
        {!loading ? <ArrowRight className="size-4" aria-hidden /> : null}
      </Button>

      <div className="border-t border-line pt-4 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          Sign in
        </Link>
      </div>
    </form>
  );
}
