import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getActiveWorkspaceId } from "@/lib/workspace";

export type DashboardWorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  active: boolean;
};

export type DashboardBootstrap = {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    isSuperAdmin: boolean;
  };
  workspaces: DashboardWorkspaceSummary[];
  activeWorkspace: DashboardWorkspaceSummary | null;
};

export async function getDashboardBootstrap(): Promise<DashboardBootstrap | null> {
  const user = await getCurrentUser();
  if (!user?.id) return null;

  const memberships = await prisma.workspaceMember.findMany({
    where: { userId: user.id },
    select: {
      role: true,
      workspaceId: true,
      workspace: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const activeWorkspaceId = await getActiveWorkspaceId();
  const resolvedActiveWorkspaceId =
    memberships.some((membership) => membership.workspaceId === activeWorkspaceId)
      ? activeWorkspaceId
      : memberships[0]?.workspaceId;

  const workspaces = memberships.map((membership) => ({
    id: membership.workspace.id,
    name: membership.workspace.name,
    slug: membership.workspace.slug,
    role: membership.role,
    active: membership.workspace.id === resolvedActiveWorkspaceId,
  }));

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      isSuperAdmin: Boolean((user as { isSuperAdmin?: unknown }).isSuperAdmin),
    },
    workspaces,
    activeWorkspace:
      workspaces.find((workspace) => workspace.active) || workspaces[0] || null,
  };
}
