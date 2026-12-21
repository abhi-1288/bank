import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import CreditCardRounded from "@mui/icons-material/CreditCardRounded";
import PhoneAndroidRounded from "@mui/icons-material/PhoneAndroidRounded";
import ShieldRounded from "@mui/icons-material/ShieldRounded";
import { LoginForm } from "@/components/auth/login-form";
import { BankCard, BankLogo } from "@/components/banking/visual-assets";

export default function CustomerLoginPage() {
  return (
    <main className="bank-mesh-bg flex flex-1 items-center justify-center px-4 py-10">
      <div className="panel grid w-full max-w-5xl items-stretch overflow-hidden rounded-3xl lg:grid-cols-2">
        <section className="hero-banking hidden flex-col justify-between p-10 text-white lg:flex">
          <div className="flex items-center gap-3">
            <BankLogo initials="BA" size={40} />
            <div>
              <span className="block text-base font-extrabold tracking-tight">BANK APP</span>
              <span className="block text-xs text-white/75">Customer Internet Banking</span>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold leading-tight tracking-tight">
                Personal &amp; corporate banking made clear.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                Sign in with your bank code, home branch, bank secret code, account number, and password set by your branch employee.
              </p>
            </div>

            <div className="max-w-sm">
              <BankCard
                bankName="DIGITAL BANKING"
                type="DEBIT"
                network="RuPay"
                maskedNumber="4532  ••••  ••••  8841"
                holderName="Valued Customer"
                expiry="12/29"
                status="PROTECTED"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs text-white/85">
              <div className="flex items-center gap-2">
                <AccountBalanceRounded sx={{ fontSize: 16, color: "#5eead4" }} />
                <span>Live account balances</span>
              </div>
              <div className="flex items-center gap-2">
                <PhoneAndroidRounded sx={{ fontSize: 16, color: "#5eead4" }} />
                <span>UPI &amp; FASTag sandbox</span>
              </div>
              <div className="flex items-center gap-2">
                <CreditCardRounded sx={{ fontSize: 16, color: "#5eead4" }} />
                <span>Cards, FD/RD &amp; loans</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldRounded sx={{ fontSize: 16, color: "#5eead4" }} />
                <span>Session &amp; dispute controls</span>
              </div>
            </div>
          </div>

          <p className="text-xs text-white/65">Dedicated Customer Banking Sign-In</p>
        </section>

        <section className="p-6 sm:p-10">
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Customer Banking Portal
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-ink">Customer Sign In</h2>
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
