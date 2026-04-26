import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";

// GET /api/admin/customers/[id] — full customer workspace details
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const workspace = await prisma.workspace.findUnique({
    where: { id: params.id },
    include: {
      owner: { select: { id: true, name: true, email: true, createdAt: true, image: true } },
      subscription: true,
      members: {
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      },
      whatsappConfig: {
        select: {
          id: true,
          phoneNumberId: true,
          displayPhoneNumber: true,
          isActive: true,
          businessAccountId: true,
        },
      },
      vapiConfig: {
        select: {
          id: true,
          assistantId: true,
          phoneNumberId: true,
          isActive: true,
        },
      },
      _count: {
        select: {
          leads: true,
          conversations: true,
          sequences: true,
          members: true,
          knowledgeBases: true,
        },
      },
    },
  });

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  // Get message and call counts
  const [messageCount, callCount] = await Promise.all([
    prisma.message.count({
      where: { conversation: { workspaceId: workspace.id } },
    }),
    prisma.callLog.count({
      where: { lead: { workspaceId: workspace.id } },
    }),
  ]);

  return NextResponse.json({
    customer: {
      ...workspace,
      messageCount,
      callCount,
    },
  });
}

// DELETE /api/admin/customers/[id] — delete workspace (soft: just deactivate)
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const workspace = await prisma.workspace.findUnique({
    where: { id: params.id },
  });

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  // Deactivate WhatsApp and Vapi configs
  await Promise.all([
    prisma.whatsAppConfig.updateMany({
      where: { workspaceId: workspace.id },
      data: { isActive: false },
    }),
    prisma.vapiConfig.updateMany({
      where: { workspaceId: workspace.id },
      data: { isActive: false },
    }),
  ]);

  return NextResponse.json({ message: "Workspace deactivated" });
}
