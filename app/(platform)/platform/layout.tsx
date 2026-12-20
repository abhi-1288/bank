export const instant = false;

import { requirePageSession } from "@/lib/auth/access";

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  await requirePageSession("PLATFORM");
  return children;
}
