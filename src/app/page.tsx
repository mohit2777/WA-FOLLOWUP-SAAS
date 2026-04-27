import { redirect } from "next/navigation";

import PortalLoginCard from "@/components/auth/portal-login-card";
import { auth } from "@/lib/auth";

export default async function HomePage() {
  const session = await auth();

  if (session?.user?.id) {
    redirect((session.user as any).isSuperAdmin ? "/admin/overview" : "/dashboard");
  }

  return (
    <PortalLoginCard
      portal="client"
      title="LeadFlow AI"
      subtitle="Workspace sign-in"
    />
  );
}
