import { redirect } from "next/navigation";

import ConsultantShell from "@/components/consultant/consultant-shell";
import { getDashboardBootstrap } from "@/lib/dashboard-bootstrap";

export default async function ConsultantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const bootstrap = await getDashboardBootstrap();
  if (!bootstrap) redirect("/");

  return (
    <ConsultantShell
      userName={bootstrap.user.name || bootstrap.user.email || "Consultant"}
      workspaceName={bootstrap.activeWorkspace?.name || "Workspace"}
      workspaceRole={bootstrap.activeWorkspace?.role || null}
      isSuperAdmin={bootstrap.user.isSuperAdmin}
    >
      {children}
    </ConsultantShell>
  );
}
