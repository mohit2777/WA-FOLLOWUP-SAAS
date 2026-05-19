import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { getActiveWorkspaceId } from "@/lib/workspace";

export async function getCurrentUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return session.user;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  return user;
}

export async function getCurrentWorkspace() {
  const user = await requireUser();

  const activeId = await getActiveWorkspaceId();

  // If an active workspace is set, verify the user still has access
  if (activeId) {
    const membership = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: activeId, userId: user.id! } },
      include: { workspace: true },
    });
    if (membership) return (membership as any).workspace;
  }

  // Fallback: pick the oldest workspace the user belongs to
  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: user.id! },
    include: { workspace: true },
    orderBy: { createdAt: "asc" },
  });

  if (!membership) {
    if ((user as any).isSuperAdmin) {
      redirect("/admin/customers");
    }
    redirect("/");
  }
  return membership.workspace;
}

export async function requireWorkspaceAccess(workspaceId: string) {
  const user = await requireUser();

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId: user.id! },
    },
  });

  if (!membership) {
    throw new Error("Access denied");
  }

  return membership;
}

/**
 * API-safe version of getCurrentWorkspace.
 * Returns { workspace, membership } or null (won't redirect/throw).
 */
export async function getWorkspaceForAPI(userId: string) {
  const activeId = await getActiveWorkspaceId();

  if (activeId) {
    const membership = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: activeId, userId } },
      include: { workspace: true },
    });
    if (membership) return membership;
  }

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId },
    include: { workspace: true },
    orderBy: { createdAt: "asc" },
  });

  return membership;
}
