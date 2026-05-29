export type WorkspaceDashboardRole = "OWNER" | "ADMIN" | "MEMBER" | null;

const SUPER_ADMIN_ONLY_PREFIXES = [
  "/dashboard/agents",
  "/dashboard/ai-traces",
  "/dashboard/prompt-preview",
  "/dashboard/api-keys",
  "/dashboard/sequences",
  "/dashboard/notifications",
];

export function isSuperAdminOnlyDashboardPath(pathname: string) {
  return SUPER_ADMIN_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function getDashboardAccessDecision(input: {
  pathname: string;
  isSuperAdmin: boolean;
  workspaceRole: WorkspaceDashboardRole;
}) {
  if (!input.isSuperAdmin && input.workspaceRole === "MEMBER") {
    return { allowed: false, redirectTo: "/consultant" };
  }

  if (
    !input.isSuperAdmin &&
    isSuperAdminOnlyDashboardPath(input.pathname)
  ) {
    return { allowed: false, redirectTo: "/dashboard" };
  }

  return { allowed: true, redirectTo: null };
}
