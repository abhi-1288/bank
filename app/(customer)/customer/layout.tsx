export const instant = false;

import { requirePageSession } from "@/lib/auth/access";

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  await requirePageSession("CUSTOMER");
  return children;
}
