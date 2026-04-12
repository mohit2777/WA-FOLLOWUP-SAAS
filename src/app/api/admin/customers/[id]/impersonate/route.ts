import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { setActiveWorkspaceId } from "@/lib/workspace";

// POST /api/admin/customers/[id]/impersonate — switch admin into customer workspace
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error, user } = await requireSuperAdmin();
  if (error) return error;

  const workspace = await prisma.workspace.findUnique({
    where: { id: params.id },
    select: { id: true, name: true },
  });

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  // Ensure super admin has a membership in this workspace (create if none)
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
  setActiveWorkspaceId(workspace.id);

  return NextResponse.json({
    success: true,
    workspaceId: workspace.id,
    workspaceName: workspace.name,
  });
}
