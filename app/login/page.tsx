import Link from "next/link";
import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import BusinessRounded from "@mui/icons-material/BusinessRounded";
import PersonRounded from "@mui/icons-material/PersonRounded";
import ShieldRounded from "@mui/icons-material/ShieldRounded";
import LockRounded from "@mui/icons-material/LockRounded";
import VerifiedUserRounded from "@mui/icons-material/VerifiedUserRounded";
import { BankLogo } from "@/components/banking/visual-assets";

export default function LoginChooserPage() {
  return (
    <main className="bank-mesh-bg flex flex-1 items-center justify-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-5xl space-y-8">
        {/* Modern Hero Header */}
        <div className="hero-banking relative overflow-hidden rounded-3xl p-8 text-white shadow-xl sm:p-10">
          <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <div className="mb-4 flex items-center gap-3">
                <BankLogo initials="BA" size={44} />
                <div>
                  <p className="text-base font-extrabold tracking-tight">BANK APP</p>
                  <p className="text-xs text-white/75">Multi-Bank Digital Core Banking Platform</p>
                </div>
              </div>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Modern banking infrastructure, built for every desk.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                Choose your dedicated workspace below. Customers and bank officials sign in through separate isolated gateways.
              </p>
            </div>
            <div className="grid shrink-0 grid-cols-1 gap-2.5 text-xs text-white/90 sm:grid-cols-2 md:grid-cols-1">
              <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
                <ShieldRounded sx={{ fontSize: 18, color: "#5eead4" }} />
                <span>Multi-tenant isolation &amp; RBAC</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
                <LockRounded sx={{ fontSize: 18, color: "#5eead4" }} />
                <span>Salted scrypt secrets &amp; 15m staff lock</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
                <VerifiedUserRounded sx={{ fontSize: 18, color: "#5eead4" }} />
                <span>Double-entry integer-paise ledger</span>
              </div>
            </div>
          </div>
        </div>

        {/* Portal Chooser Cards */}
        <div className="grid gap-5 md:grid-cols-2">
          <Link
            href="/login/customer"
            className="panel group flex flex-col justify-between p-7 transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-500/50 hover:shadow-lg"
          >
            <div>
              <div className="grid size-12 place-items-center rounded-2xl bg-teal-500/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                <PersonRounded sx={{ fontSize: 26 }} />
              </div>
              <h2 className="mt-5 text-xl font-bold tracking-tight text-ink">Customer Banking Login</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Access your accounts, transfers, UPI &amp; FASTag sandbox, deposits, loans, cards, cheque books, statements, and profile.
              </p>
            </div>
            <div className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-teal-700 transition-all group-hover:gap-3 dark:text-teal-300">
              <span>Continue as Customer</span>
              <ArrowForwardRounded sx={{ fontSize: 18 }} />
            </div>
          </Link>

          <Link
            href="/login/staff"
            className="panel group flex flex-col justify-between p-7 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-lg"
          >
            <div>
              <div className="grid size-12 place-items-center rounded-2xl bg-[#134e9b]/10 text-[#134e9b] dark:bg-blue-500/15 dark:text-blue-300">
                <BusinessRounded sx={{ fontSize: 26 }} />
              </div>
              <h2 className="mt-5 text-xl font-bold tracking-tight text-ink">Bank Officials Login</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                For Bank Owners (Bank Admin), Head Office officials, Branch Managers, Tellers, and Platform Administrators.
              </p>
            </div>
            <div className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-brand transition-all group-hover:gap-3">
              <span>Continue as Bank Official</span>
              <ArrowForwardRounded sx={{ fontSize: 18 }} />
            </div>
          </Link>
        </div>

        {/* New Bank Registration Card */}
        <div className="panel flex flex-col items-center justify-between gap-4 p-6 sm:flex-row">
          <div className="flex items-start gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
              <AccountBalanceRounded sx={{ fontSize: 22 }} />
            </span>
            <div>
              <p className="text-sm font-bold text-ink">Setting up a new bank?</p>
              <p className="mt-0.5 text-xs text-muted">
                Create a Bank Owner account with your email or mobile number and configure your bank name, first branch, IFSC code, account types, and secret code.
              </p>
            </div>
          </div>
          <Link
            href="/signup"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-gradient-to-br from-[#0b2545] to-[#134e9b] px-5 text-sm font-semibold text-white shadow-sm transition-all hover:brightness-110"
          >
            <span>Create Bank Account</span>
            <ArrowForwardRounded sx={{ fontSize: 18 }} />
          </Link>
        </div>
      </div>
    </main>
  );
}
