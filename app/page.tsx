export const instant = false;

import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { PORTAL_META } from "@/components/layout/nav-config";

export default async function Home() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  redirect(PORTAL_META[session.portal].base);
}
