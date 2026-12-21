import AccountTreeRounded from "@mui/icons-material/AccountTreeRounded";
import DomainRounded from "@mui/icons-material/DomainRounded";
import LockClockRounded from "@mui/icons-material/LockClockRounded";
import VerifiedUserRounded from "@mui/icons-material/VerifiedUserRounded";
import { LoginForm } from "@/components/auth/login-form";
import { BankLogo } from "@/components/banking/visual-assets";

export default function StaffLoginPage() {
  return (
    <main className="bank-mesh-bg flex flex-1 items-center justify-center px-4 py-10">
      <div className="panel grid w-full max-w-5xl items-stretch overflow-hidden rounded-3xl lg:grid-cols-2">
        <section className="hero-banking hidden flex-col justify-between p-10 text-white lg:flex">
          <div className="flex items-center gap-3">
            <BankLogo initials="BA" size={40} />
            <div>
              <span className="block text-base font-extrabold tracking-tight">BANK APP</span>
              <span className="block text-xs text-white/75">Bank Officials Control Portal</span>
            </div>
          </div>

          <div className="max-w-md space-y-6">
            <div>
              <h1 className="text-3xl font-bold leading-tight tracking-tight">
                Secure core operations for bank owners &amp; staff.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                Select your authorized portal, enter your bank code, choose your branch, and verify with your bank secret code.
              </p>
            </div>

            <div className="space-y-3">
              {[
                [DomainRounded, "Bank Admin, Head Office & Branch workspaces"],
                [LockClockRounded, "15-minute inactivity timeout for staff sessions"],
                [VerifiedUserRounded, "Server-enforced maker-checker & RBAC scoping"],
                [AccountTreeRounded, "Branch-isolated onboarding, KYC & cash desk"],
              ].map(([Icon, text]) => {
                const IconComp = Icon as typeof DomainRounded;
                return (
                  <div
                    key={text as string}
                    className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3 text-sm text-white/90 backdrop-blur-sm"
                  >
                    <IconComp sx={{ fontSize: 18, color: "#5eead4" }} />
                    <span>{text as string}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-white/65">Dedicated Bank Officials Sign-In</p>
        </section>

        <section className="p-6 sm:p-10">
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-wider text-brand">
              Staff &amp; Administration
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-ink">Bank Officials Sign In</h2>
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
