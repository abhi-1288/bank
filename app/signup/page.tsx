import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import DomainRounded from "@mui/icons-material/DomainRounded";
import KeyRounded from "@mui/icons-material/KeyRounded";
import VerifiedUserRounded from "@mui/icons-material/VerifiedUserRounded";
import { SignupForm } from "@/components/auth/signup-form";
import { BankLogo } from "@/components/banking/visual-assets";

export default function SignupPage() {
  return (
    <main className="bank-mesh-bg flex flex-1 items-center justify-center px-4 py-10">
      <div className="panel grid w-full max-w-5xl overflow-hidden rounded-3xl lg:grid-cols-2">
        <section className="hero-banking relative hidden flex-col justify-between p-10 text-white lg:flex">
          <div className="flex items-center gap-3">
            <BankLogo initials="BA" size={42} />
            <span>
              <span className="block text-base font-extrabold tracking-tight">BANK APP</span>
              <span className="block text-xs text-white/75">Multi-bank digital banking platform</span>
            </span>
          </div>
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold leading-tight tracking-tight">
                Launch your bank workspace in minutes.
              </h1>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/80">
                Create your Bank Owner account with your email or mobile number. Next, set up your bank name, first branch, IFSC code, bank secret code, and account type codes.
              </p>
            </div>
            <div className="space-y-3">
              {[
                { Icon: DomainRounded, text: "Auto-generated editable branch IFSC code" },
                { Icon: KeyRounded, text: "Bank-only secret code stored securely hashed" },
                { Icon: AccountBalanceRounded, text: "Custom account type codes & numbering rules" },
                { Icon: VerifiedUserRounded, text: "Clean ledger ready for real onboarding" },
              ].map((item) => (
                <div
                  key={item.text}
                  className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3 text-sm text-white/90 backdrop-blur-sm"
                >
                  <item.Icon sx={{ fontSize: 18, color: "#5eead4" }} />
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-white/65">No preloaded dummy accounts or balances</p>
        </section>
        <section className="p-7 sm:p-10">
          <div className="mb-7">
            <p className="text-xs font-bold uppercase tracking-wider text-brand">Bank Owner Onboarding</p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-ink">Create your bank account</h2>
            <p className="mt-1 text-sm text-muted">
              Sign up using your email or mobile number. You will configure your bank details on the next step.
            </p>
          </div>
          <SignupForm />
        </section>
      </div>
    </main>
  );
}