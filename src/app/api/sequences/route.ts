import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { checkPlanLimit, getWorkspacePlan } from "@/lib/stripe";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const sequences = await prisma.sequence.findMany({
    where: { workspaceId: membership.workspaceId },
    include: {
      _count: { select: { enrollments: true, nodes: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json(sequences);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const { name, description, flowData, nodes } = await req.json();

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  // Check if workspace plan is expired
  const plan = await getWorkspacePlan(membership.workspaceId);
  if (plan === "expired") {
    return NextResponse.json({ error: "Your trial has expired. Please upgrade to continue." }, { status: 403 });
  }

  // Check sequence limit
  const currentCount = await prisma.sequence.count({ where: { workspaceId: membership.workspaceId } });
  const limitCheck = await checkPlanLimit(membership.workspaceId, "sequences", currentCount);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      { error: `Sequence limit reached (${limitCheck.limit} on ${limitCheck.plan} plan). Please upgrade.` },
      { status: 403 }
    );
  }

  const sequence = await prisma.$transaction(async (tx) => {
    const seq = await tx.sequence.create({
      data: {
        workspaceId: membership.workspaceId,
        name,
        description,
        flowData: flowData || { nodes: [], edges: [] },
      },
    });

    // Create nodes if provided
    if (nodes && Array.isArray(nodes)) {
      for (const node of nodes) {
        await tx.sequenceNode.create({
          data: {
            sequenceId: seq.id,
            nodeId: node.id,
            type: node.type,
            config: node.data || {},
            position: node.position || { x: 0, y: 0 },
            order: node.order || 0,
          },
        });
      }
    }

    return seq;
  });

  return NextResponse.json(sequence, { status: 201 });
}
