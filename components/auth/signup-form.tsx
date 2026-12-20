"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LockKeyhole, Mail, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";

export function SignupForm() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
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
          email: email.trim(),
          password,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.detail ?? data.title ?? "Sign up failed. Check your details and try again.");
        return;
      }
      router.push(data.redirectTo ?? "/platform");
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
      <Field label="Full name" htmlFor="displayName">
        <div className="relative">
          <UserRound className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" aria-hidden />
          <Input
            id="displayName"
            type="text"
            className="pl-10"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Alex Rivera"
            autoComplete="name"
            minLength={2}
            maxLength={120}
            required
          />
        </div>
      </Field>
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
            autoComplete="email"
            maxLength={254}
            required
          />
        </div>
      </Field>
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
      <Button type="submit" size="lg" className={cn("w-full")} disabled={loading}>
        {loading ? "Creating account…" : "Create account"}
        {!loading ? <ArrowRight className="size-4" aria-hidden /> : null}
      </Button>
      <div className="border-t border-line pt-4 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          Sign in
        </Link>
      </div>
      <p className="text-center text-[11px] leading-relaxed text-muted">
        Development environment only. Registers a Platform Admin account with synthetic identity details.
      </p>
    </form>
  );
}
