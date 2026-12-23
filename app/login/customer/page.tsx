import { AuthSplitShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export default function CustomerLoginPage() {
  return (
    <AuthSplitShell variant="customer">
      <LoginForm audience="customer" />
    </AuthSplitShell>
  );
}
