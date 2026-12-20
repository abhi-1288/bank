import { Building2, GitBranch, LockKeyhole, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";

export default function StaffLoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-canvas px-4 py-10">
      <div className="grid w-full max-w-5xl items-stretch overflow-hidden rounded-2xl border border-line bg-surface lg:grid-cols-2">
        <section className="hidden flex-col justify-between bg-[#0b2545] p-10 text-white lg:flex">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-white/15 text-sm font-bold tracking-tight">
              BA
            </span>
            <div>
              <span className="block text-base font-bold tracking-tight">BANK APP</span>
              <span className="block text-xs text-white/75">Bank Officials Control Portal</span>
            </div>
          </div>
          <div className="max-w-md">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight">
              Secure access for bank owners &amp; employees.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-white/80">
              Select your authorized portal, enter your bank code, choose your branch from the dropdown, and verify with your bank secret code.
            </p>
            <div className="mt-8 space-y-3 text-sm text-white/85">
              <div className="flex items-center gap-3">
                <Building2 className="size-4 shrink-0 text-emerald-300" aria-hidden />
                <span>Bank Admin, Head Office &amp; Branch workspaces</span>
              </div>
              <div className="flex items-center gap-3">
                <LockKeyhole className="size-4 shrink-0 text-emerald-300" aria-hidden />
                <span>15-minute inactivity timeout for staff sessions</span>
              </div>
              <div className="flex items-center gap-3">
                <ShieldCheck className="size-4 shrink-0 text-emerald-300" aria-hidden />
                <span>Server-enforced maker-checker &amp; RBAC scoping</span>
              </div>
              <div className="flex items-center gap-3">
                <GitBranch className="size-4 shrink-0 text-emerald-300" aria-hidden />
                <span>Branch-isolated customer onboarding &amp; cash desk</span>
              </div>
            </div>
          </div>
          <p className="text-xs text-white/65">Dedicated Bank Officials Sign-In</p>
        </section>

        <section className="p-6 sm:p-10">
          <div className="mb-6">
            <p className="text-xs font-semibold text-brand">Staff &amp; Administration</p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">Bank Officials Sign In</h2>
            <p className="mt-1 text-sm text-muted">
              Choose your portal, enter your bank code &amp; secret code, then select your branch.
            </p>
          </div>
          <LoginForm audience="staff" />
        </section>
      </div>
    </main>
  );
}
