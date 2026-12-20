import Link from "next/link";
import { ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ForbiddenPage() {
  return (
    <main className="grid flex-1 place-items-center px-4">
      <div className="panel max-w-md p-8 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-danger/10 text-danger">
          <ShieldX className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-semibold text-ink">Access denied</h1>
        <p className="mt-2 text-sm text-muted">
          Your current role does not permit access to this portal or action. Access is denied by default.
        </p>
        <Link href="/login" className="mt-6 inline-block">
          <Button>Return to sign in</Button>
        </Link>
      </div>
    </main>
  );
}
