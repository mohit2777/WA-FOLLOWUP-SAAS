import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";
import { getActiveWorkspaceId, setActiveWorkspaceId } from "@/lib/workspace";
import { deleteWorkspaceCascade } from "@/lib/workspace-admin";

// GET /api/workspaces — list all workspaces the user belongs to
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const memberships = await prisma.workspaceMember.findMany({
    where: { userId: user.id },
    include: {
      workspace: {
        include: {
          _count: { select: { members: true, leads: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const activeWorkspaceId = getActiveWorkspaceId();
  const resolvedActiveWorkspaceId =
    memberships.some((membership) => membership.workspaceId === activeWorkspaceId)
      ? activeWorkspaceId
      : memberships[0]?.workspaceId;

  const workspaces = memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    slug: m.workspace.slug,
    role: m.role,
    active: m.workspace.id === resolvedActiveWorkspaceId,
    memberCount: m.workspace._count.members,
    leadCount: m.workspace._count.leads,
    createdAt: m.workspace.createdAt,
  }));

  return NextResponse.json(workspaces);
}

// POST /api/workspaces — create a new workspace
export async function POST(req: NextRequest) {
  return NextResponse.json(
    { error: "Create clients from the admin dashboard." },
    { status: 403 }
  );
}

// DELETE /api/workspaces — delete a workspace (owner only)
export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, confirmation } = await req.json();

  if (!workspaceId || typeof workspaceId !== "string") {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  if (confirmation !== "DELETE WORKSPACE") {
    return NextResponse.json(
      { error: 'Please type "DELETE WORKSPACE" to confirm' },
      { status: 400 }
    );
  }

  // Verify ownership
  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: user.id!, workspaceId, role: "OWNER" },
  });
  if (!membership) {
    return NextResponse.json({ error: "Only the workspace owner can delete it" }, { status: 403 });
  }

  const fallbackMembership = await prisma.workspaceMember.findFirst({
    where: {
      userId: user.id!,
      workspaceId: { not: workspaceId },
    },
    orderBy: { createdAt: "asc" },
    select: { workspaceId: true },
  });

  // Log the deletion before destroying data
  await createAuditLog({
    action: "workspace.delete",
    workspaceId,
    userId: user.id!,
    resource: "workspace",
    resourceId: workspaceId,
    details: "Workspace deleted by owner",
  });

  // Cascading delete in transaction
  await prisma.$transaction(async (tx) => {
    await deleteWorkspaceCascade(tx, workspaceId);
  });

  if (fallbackMembership?.workspaceId) {
    setActiveWorkspaceId(fallbackMembership.workspaceId);
  }

  return NextResponse.json({
    deleted: true,
    nextWorkspaceId: fallbackMembership?.workspaceId ?? null,
  });
}
