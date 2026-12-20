import Link from "next/link";
import { ArrowRight, Landmark, ShieldCheck, UserRound, Building2 } from "lucide-react";

export default function LoginChooserPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-4xl space-y-8">
        <div className="text-center">
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-[#0f3d6e] text-base font-bold text-white">
            BA
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Sign in to BANK APP</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Choose your sign-in portal below. Customers and bank officials use separate secure login routes.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <Link
            href="/login/customer"
            className="panel group flex flex-col justify-between p-7 transition-all hover:border-brand/50"
          >
            <div>
              <div className="grid size-11 place-items-center rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                <UserRound className="size-5" aria-hidden />
              </div>
              <h2 className="mt-5 text-xl font-semibold text-ink">Customer Banking Login</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Access your accounts, transfers, UPI &amp; FASTag sandbox, deposits, loans, cards, statements, and profile.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand group-hover:gap-3 transition-all">
              Continue as Customer <ArrowRight className="size-4" aria-hidden />
            </div>
          </Link>

          <Link
            href="/login/staff"
            className="panel group flex flex-col justify-between p-7 transition-all hover:border-brand/50"
          >
            <div>
              <div className="grid size-11 place-items-center rounded-xl bg-brand/10 text-brand">
                <Building2 className="size-5" aria-hidden />
              </div>
              <h2 className="mt-5 text-xl font-semibold text-ink">Bank Officials Login</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                For Bank Owners (Bank Admin), Head Office officials, Branch Managers, Tellers, and Platform Administrators.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand group-hover:gap-3 transition-all">
              Continue as Bank Official <ArrowRight className="size-4" aria-hidden />
            </div>
          </Link>
        </div>

        <div className="panel flex flex-col items-center justify-between gap-4 p-6 sm:flex-row">
          <div className="flex items-start gap-3">
            <Landmark className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <div>
              <p className="text-sm font-semibold text-ink">Setting up a new bank?</p>
              <p className="text-xs text-muted">
                Create a Bank Owner account with your email or mobile number and configure your bank name, first branch, IFSC code, and secret code.
              </p>
            </div>
          </div>
          <Link
            href="/signup"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#0f3d6e] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0c3158]"
          >
            Create Bank Account <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-muted">
          <ShieldCheck className="size-3.5 text-brand" aria-hidden />
          <span>No preloaded dummy accounts · Protected by bank secret codes &amp; hashed credentials</span>
        </div>
      </div>
    </main>
  );
}
