import { ShieldCheck, Landmark, LockKeyhole, Building2 } from "lucide-react";
import { SignupForm } from "@/components/auth/signup-form";

export default function SignupPage() {
  return (
    <main className="grid-glow flex flex-1 items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-line bg-surface shadow-xl lg:grid-cols-2">
        <section className="relative hidden flex-col justify-between bg-[#0f3d6e] p-10 text-white lg:flex">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-white/15 text-base font-bold">BA</span>
            <span>
              <span className="block text-base font-bold tracking-tight">BANK APP</span>
              <span className="block text-xs text-white/75">Multi-bank digital banking platform</span>
            </span>
          </div>
          <div>
            <h1 className="text-3xl font-semibold leading-tight tracking-tight">
              Launch your bank workspace in minutes.
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/80">
              Create your Bank Owner account with your email or mobile number. Next, set up your bank
              name, first branch, IFSC code, bank secret code, and account type codes.
            </p>
            <div className="mt-8 space-y-3">
              {[
                { icon: Building2, text: "Auto-generated editable branch IFSC code" },
                { icon: LockKeyhole, text: "Bank-only secret code stored securely hashed" },
                { icon: Landmark, text: "Custom account type codes & numbering rules" },
                { icon: ShieldCheck, text: "Zero dummy data — clean ledger ready to use" },
              ].map((item) => (
                <div key={item.text} className="flex items-center gap-3 text-sm text-white/85">
                  <item.icon className="size-4 shrink-0 text-emerald-300" strokeWidth={1.8} aria-hidden />
                  {item.text}
                </div>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-white/65">No preloaded dummy accounts or balances</p>
        </section>
        <section className="p-7 sm:p-10">
          <div className="mb-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">Bank Owner Onboarding</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink">Create your bank account</h2>
            <p className="mt-1.5 text-sm text-muted">
              Sign up using your email or mobile number. You will configure your bank details on the next step.
            </p>
          </div>
          <SignupForm />
        </section>
      </div>
    </main>
  );
}