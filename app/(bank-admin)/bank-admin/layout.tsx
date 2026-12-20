export const instant = false;

import { requirePageSession } from "@/lib/auth/access";

export default async function BankAdminLayout({ children }: { children: React.ReactNode }) {
  await requirePageSession("BANK_ADMIN");
  return children;
}
