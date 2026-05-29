import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import {
  getWorkspaceMembershipWithRole,
  requireSuperAdminApiAccess,
} from "@/lib/permissions";
import { checkPlanLimit, getWorkspacePlan } from "@/lib/stripe";
import { validateSequenceDefinition } from "@/lib/sequences/validation";
import { validateSequenceActivationForWorkspace } from "@/lib/sequences/server-validation";

export async function GET() {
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

  const sequences = await prisma.sequence.findMany({
    where: { workspaceId: membership.workspaceId },
    include: {
      _count: { select: { enrollments: true, nodes: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const sequencesWithValidation = await Promise.all(
    sequences.map(async (sequence) => {
      const validation = await validateSequenceActivationForWorkspace(
        membership.workspaceId,
        {
          flowData: sequence.flowData as { nodes?: unknown; edges?: unknown },
        }
      );

      return {
        ...sequence,
        validation: {
          isReady: validation.isValid,
          errorCount: validation.errors.length,
          warningCount: validation.warnings.length,
        },
      };
    })
  );

  return NextResponse.json(sequencesWithValidation);
}

export async function POST(req: NextRequest) {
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

  const { name, description, flowData, nodes } = await req.json();

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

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

  const validation = validateSequenceDefinition({ flowData, nodes });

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

  return NextResponse.json({ sequence, validation }, { status: 201 });
}
