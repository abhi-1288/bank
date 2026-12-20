export const instant = false;

import { requirePageSession } from "@/lib/auth/access";

export default async function BranchLayout({ children }: { children: React.ReactNode }) {
  await requirePageSession("BRANCH");
  return children;
}
