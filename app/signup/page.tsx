import { ShieldCheck, Landmark, LockKeyhole } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";

export default function SignupPage() {
  return (
    <main className="grid-glow flex flex-1 items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-line bg-surface shadow-xl lg:grid-cols-2">
        <section className="relative hidden flex-col justify-between bg-brand p-10 text-white lg:flex">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-white/15 text-lg font-bold">B</span>
            <span>
              <span className="block text-base font-bold tracking-tight">BANK APP</span>
              <span className="block text-xs text-white/70">Multi-tenant banking platform</span>
            </span>
          </div>
          <div>
            <h1 className="text-3xl font-semibold leading-tight tracking-tight">
              One platform. Four secure workspaces.
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">
              Head Office, Branch, Customer and Platform Admin portals with tenant isolation,
              role-based access and audited sessions.
            </p>
            <div className="mt-8 space-y-3">
              {[
                { icon: ShieldCheck, text: "Deny-by-default RBAC and tenant scoping" },
                { icon: LockKeyhole, text: "Argon2id credentials and revocable sessions" },
                { icon: Landmark, text: "Ledger-ready financial integrity design" },
              ].map((item) => (
                <div key={item.text} className="flex items-center gap-3 text-sm text-white/85">
                  <item.icon className="size-4" strokeWidth={1.8} aria-hidden />
                  {item.text}
                </div>
              ))}
            </div>
            <p className="text-[11px] text-white/60">Development build · synthetic data only</p>
          </div>
        </section>
        <section className="p-7 sm:p-10">
          <div className="mb-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">Secure access</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink">Create your account</h2>
            <p className="mt-1.5 text-sm text-muted">
              Choose the portal you are authorized to use and register your synthetic identity.
            </p>
          </div>
          <LoginForm defaultTenantCode="SYNTHA" />
        </section>
      </div>
    </main>
  );
}