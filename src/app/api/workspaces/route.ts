import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { generateSlug } from "@/lib/utils";
import { createAuditLog } from "@/lib/audit";
import { setActiveWorkspaceId } from "@/lib/workspace";
import { createTrialSubscription } from "@/lib/stripe";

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

  const workspaces = memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    slug: m.workspace.slug,
    role: m.role,
    memberCount: m.workspace._count.members,
    leadCount: m.workspace._count.leads,
    createdAt: m.workspace.createdAt,
  }));

  return NextResponse.json(workspaces);
}

// POST /api/workspaces — create a new workspace
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // S19: Limit workspace creation (max 5 per user)
  const existingCount = await prisma.workspaceMember.count({
    where: { userId: user.id!, role: "OWNER" },
  });
  if (existingCount >= 5) {
    return NextResponse.json(
      { error: "Maximum of 5 workspaces allowed. Please delete one to create another." },
      { status: 403 }
    );
  }

  const { name } = await req.json();
  if (!name || typeof name !== "string" || name.trim().length < 2) {
    return NextResponse.json({ error: "Workspace name must be at least 2 characters" }, { status: 400 });
  }

  const workspace = await prisma.workspace.create({
    data: {
      name: name.trim(),
      slug: generateSlug(name) + "-" + Date.now().toString(36),
      ownerId: user.id!,
      members: {
        create: { userId: user.id!, role: "OWNER" },
      },
    },
  });

  await createTrialSubscription(workspace.id);

  return NextResponse.json(workspace, { status: 201 });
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

  // Check this isn't the user's only workspace
  const ownedCount = await prisma.workspaceMember.count({
    where: { userId: user.id!, role: "OWNER" },
  });
  if (ownedCount <= 1) {
    return NextResponse.json(
      { error: "Cannot delete your only workspace. Create another one first, or delete your account." },
      { status: 400 }
    );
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
    await tx.message.deleteMany({ where: { conversation: { workspaceId } } });
    await tx.conversation.deleteMany({ where: { workspaceId } });
    await tx.booking.deleteMany({ where: { workspaceId } });
    await tx.callLog.deleteMany({ where: { lead: { workspaceId } } });
    await tx.sequenceEnrollment.deleteMany({ where: { sequence: { workspaceId } } });
    await tx.sequenceNode.deleteMany({ where: { sequence: { workspaceId } } });
    await tx.sequence.deleteMany({ where: { workspaceId } });
    await tx.lead.deleteMany({ where: { workspaceId } });
    await tx.knowledgeDocument.deleteMany({ where: { knowledgeBase: { workspaceId } } });
    await tx.knowledgeBase.deleteMany({ where: { workspaceId } });
    await tx.crmSyncLog.deleteMany({ where: { workspaceId } });
    await tx.crmConfig.deleteMany({ where: { workspaceId } });
    await tx.whatsAppConfig.deleteMany({ where: { workspaceId } });
    await tx.retellConfig.deleteMany({ where: { workspaceId } });
    await tx.aIConfig.deleteMany({ where: { workspaceId } });
    await tx.calendarConfig.deleteMany({ where: { workspaceId } });
    await tx.workspaceInvitation.deleteMany({ where: { workspaceId } });
    await tx.notificationPreference.deleteMany({ where: { workspaceId } });
    await tx.workspaceMember.deleteMany({ where: { workspaceId } });
    await tx.auditLog.deleteMany({ where: { workspaceId } });
    await tx.subscription.deleteMany({ where: { workspaceId } });
    await tx.usageRecord.deleteMany({ where: { workspaceId } });
    await tx.apiKey.deleteMany({ where: { workspaceId } });
    await tx.workspace.delete({ where: { id: workspaceId } });
  });

  if (fallbackMembership?.workspaceId) {
    setActiveWorkspaceId(fallbackMembership.workspaceId);
  }

  return NextResponse.json({
    deleted: true,
    nextWorkspaceId: fallbackMembership?.workspaceId ?? null,
  });
}
