import { AuthSplitShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";

export default function SignupPage() {
  return (
    <AuthSplitShell variant="signup">
      <SignupForm />
    </AuthSplitShell>
  );
}