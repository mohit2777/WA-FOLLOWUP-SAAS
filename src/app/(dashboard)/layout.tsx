import { redirect } from "next/navigation";
import { headers } from "next/headers";

import DashboardShell from "@/components/dashboard/dashboard-shell";
import { getDashboardAccessDecision } from "@/lib/dashboard-access";
import { getDashboardBootstrap } from "@/lib/dashboard-bootstrap";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const bootstrap = await getDashboardBootstrap();
  if (!bootstrap) redirect("/");

  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-pathname") || "/dashboard";
  const access = getDashboardAccessDecision({
    pathname,
    isSuperAdmin: bootstrap.user.isSuperAdmin,
    workspaceRole: bootstrap.activeWorkspace?.role || null,
  });

  if (!access.allowed && access.redirectTo) {
    redirect(access.redirectTo);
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
