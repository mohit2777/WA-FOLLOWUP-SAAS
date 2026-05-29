import { redirect } from "next/navigation";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import { getDashboardBootstrap } from "@/lib/dashboard-bootstrap";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const bootstrap = await getDashboardBootstrap();
  if (!bootstrap) redirect("/");
  if (!bootstrap.user.isSuperAdmin && bootstrap.activeWorkspace?.role === "MEMBER") {
    redirect("/consultant");
  }

  return (
    <DashboardShell
      isSuperAdmin={bootstrap.user.isSuperAdmin}
      workspaceRole={bootstrap.activeWorkspace?.role || null}
      workspaces={bootstrap.workspaces}
    >
      {children}
    </DashboardShell>
  );
}
