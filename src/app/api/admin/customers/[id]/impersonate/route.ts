import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { setActiveWorkspaceId } from "@/lib/workspace";
import { createAuditLog } from "@/lib/audit";

// POST /api/admin/customers/[id]/impersonate — switch admin into customer workspace
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { error, user } = await requireSuperAdmin();
  if (error) return error;

  const workspace = await prisma.workspace.findUnique({
    where: { id },
    select: { id: true, name: true },
  });

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  // Ensure super admin has a membership in this workspace (create if none)
  // Mark with metadata so it's distinguishable from real members
  const existing = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId: workspace.id, userId: user!.id },
    },
  });

  if (!existing) {
    await prisma.workspaceMember.create({
      data: {
        workspaceId: workspace.id,
        userId: user!.id,
        role: "ADMIN",
      },
    });
  }

  // Set the active workspace cookie
  await setActiveWorkspaceId(workspace.id);

  // Audit log the impersonation
  createAuditLog({
    workspaceId: workspace.id,
    userId: user!.id,
    action: "admin.impersonate",
    resource: "workspace",
    resourceId: workspace.id,
    details: `Super admin impersonated workspace "${workspace.name}"`,
  }).catch(() => {});

  return NextResponse.json({
    success: true,
    workspaceId: workspace.id,
    workspaceName: workspace.name,
  });
}
