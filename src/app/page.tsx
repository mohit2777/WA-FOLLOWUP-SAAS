import { redirect } from "next/navigation";

import PortalLoginCard from "@/components/auth/portal-login-card";
import { auth } from "@/lib/auth";

export default async function HomePage() {
  const session = await auth();

  if (session?.user?.id) {
    // Route super-admins through the admin login page so it can safely
    // re-validate DB access before sending them into the admin shell.
    redirect((session.user as any).isSuperAdmin ? "/admin" : "/dashboard");
  }

  return (
    <PortalLoginCard
      portal="client"
      title="LeadFlow AI - Passive income generator , riding the AI era"
      subtitle="Workspace sign-in"
    />
  );
}
