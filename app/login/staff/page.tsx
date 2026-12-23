import { AuthSplitShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export default function StaffLoginPage() {
  return (
    <AuthSplitShell variant="staff">
      <LoginForm audience="staff" />
    </AuthSplitShell>
  );
}
