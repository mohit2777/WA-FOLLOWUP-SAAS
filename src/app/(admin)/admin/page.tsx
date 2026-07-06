import { redirect } from "next/navigation";

import PortalLoginCard from "@/components/auth/portal-login-card";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function AdminLoginPage() {
  const session = await auth();

  if (session?.user?.id) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { isSuperAdmin: true },
      });

      if (user?.isSuperAdmin) {
        redirect("/admin/overview");
      }

      redirect("/dashboard");
    } catch (error) {
      console.error("Admin login page failed to validate session:", error);
    }
  }

  return (
    <PortalLoginCard
      portal="admin"
      title="LeadFlow AI - Passive income generator , riding the AI era"
      subtitle="Super-admin sign-in"
    />
  );
}
