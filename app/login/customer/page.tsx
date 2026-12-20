import { CreditCard, Landmark, ShieldCheck, Smartphone } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";

export default function CustomerLoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-canvas px-4 py-10">
      <div className="grid w-full max-w-5xl items-stretch overflow-hidden rounded-2xl border border-line bg-surface lg:grid-cols-2">
        <section className="hidden flex-col justify-between bg-[#0f3d6e] p-10 text-white lg:flex">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-white/15 text-sm font-bold tracking-tight">
              BA
            </span>
            <div>
              <span className="block text-base font-bold tracking-tight">BANK APP</span>
              <span className="block text-xs text-white/75">Customer Internet Banking</span>
            </div>
          </div>
          <div className="max-w-md">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight">
              Personal &amp; corporate banking made clear.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-white/80">
              Sign in with your bank code, home branch, bank secret code, account number, and password set by your branch employee.
            </p>
            <div className="mt-8 space-y-3 text-sm text-white/85">
              <div className="flex items-center gap-3">
                <Landmark className="size-4 shrink-0 text-emerald-300" aria-hidden />
                <span>Real-time account balances &amp; statements</span>
              </div>
              <div className="flex items-center gap-3">
                <Smartphone className="size-4 shrink-0 text-emerald-300" aria-hidden />
                <span>Transfers, UPI QR, &amp; FASTag Sandbox adapters</span>
              </div>
              <div className="flex items-center gap-3">
                <CreditCard className="size-4 shrink-0 text-emerald-300" aria-hidden />
                <span>FD/RD booking, loans, cards &amp; cheque services</span>
              </div>
              <div className="flex items-center gap-3">
                <ShieldCheck className="size-4 shrink-0 text-emerald-300" aria-hidden />
                <span>Active device session &amp; dispute controls</span>
              </div>
            </div>
          </div>
          <p className="text-xs text-white/65">Dedicated Customer Banking Sign-In</p>
        </section>

        <section className="p-6 sm:p-10">
          <div className="mb-6">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Customer Banking Portal</p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">Customer Sign In</h2>
            <p className="mt-1 text-sm text-muted">
              Enter your bank code, branch, bank secret code, account number, and password.
            </p>
          </div>
          <LoginForm audience="customer" />
        </section>
      </div>
    </main>
  );
}
