import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const sequence = await prisma.sequence.findFirst({
    where: { id: params.id, workspaceId: membership.workspaceId },
    include: {
      nodes: true,
      enrollments: {
        include: { lead: { select: { id: true, name: true, whatsappPhone: true, status: true } } },
        orderBy: { startedAt: "desc" },
        take: 50,
      },
    },
  });

  if (!sequence) {
    return NextResponse.json({ error: "Sequence not found" }, { status: 404 });
  }

  return NextResponse.json(sequence);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  // Verify sequence belongs to workspace
  const existing = await prisma.sequence.findFirst({
    where: { id: params.id, workspaceId: membership.workspaceId },
  });
  if (!existing) return NextResponse.json({ error: "Sequence not found" }, { status: 404 });

  const { name, description, isActive, isDefault, flowData, nodes } = await req.json();

  const sequence = await prisma.$transaction(async (tx) => {
    // If setting as default, unset other defaults
    if (isDefault) {
      await tx.sequence.updateMany({
        where: { workspaceId: membership.workspaceId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const updated = await tx.sequence.update({
      where: { id: params.id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(isActive !== undefined && { isActive }),
        ...(isDefault !== undefined && { isDefault }),
        ...(flowData !== undefined && { flowData }),
      },
    });

    // Sync nodes if provided
    if (nodes && Array.isArray(nodes)) {
      // Delete old nodes
      await tx.sequenceNode.deleteMany({ where: { sequenceId: params.id } });
      
      // Create new nodes
      for (const node of nodes) {
        await tx.sequenceNode.create({
          data: {
            sequenceId: params.id,
            nodeId: node.id,
            type: node.type,
            config: node.data || {},
            position: node.position || { x: 0, y: 0 },
            order: node.order || 0,
          },
        });
      }
    }

    return updated;
  });

  return NextResponse.json(sequence);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  // Verify sequence belongs to workspace
  const existing = await prisma.sequence.findFirst({
    where: { id: params.id, workspaceId: membership.workspaceId },
  });
  if (!existing) return NextResponse.json({ error: "Sequence not found" }, { status: 404 });

  await prisma.sequence.delete({ where: { id: params.id } });
  return NextResponse.json({ status: "deleted" });
}
