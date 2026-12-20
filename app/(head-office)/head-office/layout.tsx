export const instant = false;

import { requirePageSession } from "@/lib/auth/access";

export default async function HeadOfficeLayout({ children }: { children: React.ReactNode }) {
  await requirePageSession("HEAD_OFFICE");
  return children;
}
