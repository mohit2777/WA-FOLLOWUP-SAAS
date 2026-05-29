import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import {
  getWorkspaceMembershipWithRole,
  requireSuperAdminApiAccess,
} from "@/lib/permissions";
import { validateSequenceActivationForWorkspace } from "@/lib/sequences/server-validation";
import { validateSequenceDefinition } from "@/lib/sequences/validation";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) return superAdminResponse;

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const sequence = await prisma.sequence.findFirst({
    where: { id, workspaceId: membership.workspaceId },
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

  const validation = await validateSequenceActivationForWorkspace(
    membership.workspaceId,
    {
      flowData: sequence.flowData as { nodes?: unknown; edges?: unknown },
    }
  );

  return NextResponse.json({
    ...sequence,
    validation,
  });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) return superAdminResponse;

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  // Verify sequence belongs to workspace
  const existing = await prisma.sequence.findFirst({
    where: { id, workspaceId: membership.workspaceId },
  });
  if (!existing) return NextResponse.json({ error: "Sequence not found" }, { status: 404 });

  const { name, description, isActive, isDefault, flowData, nodes } = await req.json();

  if (
    flowData &&
    ((!Array.isArray(flowData.nodes) && flowData.nodes !== undefined) ||
      (!Array.isArray(flowData.edges) && flowData.edges !== undefined))
  ) {
    return NextResponse.json(
      { error: "Sequence flow data must contain nodes[] and edges[] arrays." },
      { status: 400 }
    );
  }

  if (nodes !== undefined && !Array.isArray(nodes)) {
    return NextResponse.json(
      { error: "Sequence nodes payload must be an array." },
      { status: 400 }
    );
  }

  const nextFlowData =
    flowData !== undefined
      ? flowData
      : (existing.flowData as { nodes?: unknown; edges?: unknown });
  const nextNodes =
    nodes !== undefined
      ? nodes
      : existing.flowData && typeof existing.flowData === "object"
        ? (existing.flowData as { nodes?: unknown }).nodes
        : undefined;
  const targetIsActive = isActive !== undefined ? Boolean(isActive) : existing.isActive;

  const draftValidation = validateSequenceDefinition({
    flowData: nextFlowData,
    nodes: nextNodes,
  });
  const activationValidation = await validateSequenceActivationForWorkspace(
    membership.workspaceId,
    {
      flowData: nextFlowData,
      nodes: nextNodes,
    }
  );

  if (targetIsActive && !activationValidation.isValid) {
    return NextResponse.json(
      {
        error: "This sequence is not ready to activate yet.",
        validation: activationValidation,
      },
      { status: 400 }
    );
  }

  const sequence = await prisma.$transaction(async (tx) => {
    // If setting as default, unset other defaults
    if (isDefault) {
      await tx.sequence.updateMany({
        where: { workspaceId: membership.workspaceId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const updated = await tx.sequence.update({
      where: { id },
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
      await tx.sequenceNode.deleteMany({ where: { sequenceId: id } });

      // Create new nodes
      for (const node of nodes) {
        await tx.sequenceNode.create({
          data: {
            sequenceId: id,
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

  return NextResponse.json({
    sequence,
    validation: targetIsActive ? activationValidation : draftValidation,
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) return superAdminResponse;

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  // Verify sequence belongs to workspace
  const existing = await prisma.sequence.findFirst({
    where: { id, workspaceId: membership.workspaceId },
  });
  if (!existing) return NextResponse.json({ error: "Sequence not found" }, { status: 404 });

  await prisma.sequence.delete({ where: { id } });
  return NextResponse.json({ status: "deleted" });
}
