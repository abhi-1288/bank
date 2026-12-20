"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LockKeyhole, Mail, Phone, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";

export function SignupForm() {
  const router = useRouter();
  const [contactMode, setContactMode] = useState<"email" | "mobile">("email");
  const [displayName, setDisplayName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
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
        setError(data.detail ?? data.title ?? "Sign up failed. Check your details and try again.");
        return;
      }
      router.push(data.redirectTo ?? "/bank-admin/setup");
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
        <Alert tone="danger" title="Sign up failed">
          {error}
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

      <Field label="Password" htmlFor="password" hint="Minimum 8 characters">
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

      <Field label="Confirm password" htmlFor="confirmPassword">
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
          <Input
            id="confirmPassword"
            type="password"
            className="pl-10"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            maxLength={200}
            required
          />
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
