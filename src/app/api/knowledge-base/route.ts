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

  const knowledgeBases = await prisma.knowledgeBase.findMany({
    where: { workspaceId: membership.workspaceId },
    include: {
      documents: {
        select: {
          id: true,
          title: true,
          label: true,
          guide: true,
          sourceType: true,
          status: true,
          chunkCount: true,
          createdAt: true,
          fileName: true,
          mimeType: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json(knowledgeBases);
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

  const { name, description } = await req.json();

  // Check if workspace plan is expired
  const plan = await getWorkspacePlan(membership.workspaceId);
  if (plan === "expired") {
    return NextResponse.json({ error: "Your trial has expired. Please upgrade to continue." }, { status: 403 });
  }

  // Check knowledge base limit
  const currentCount = await prisma.knowledgeBase.count({ where: { workspaceId: membership.workspaceId } });
  const limitCheck = await checkPlanLimit(membership.workspaceId, "knowledgeBases", currentCount);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      { error: `Knowledge base limit reached (${limitCheck.limit} on ${limitCheck.plan} plan). Please upgrade.` },
      { status: 403 }
    );
  }

  const kb = await prisma.knowledgeBase.create({
    data: {
      workspaceId: membership.workspaceId,
      name: name || "Default Knowledge Base",
      description: description || null,
    },
  });

  return NextResponse.json(kb, { status: 201 });
}
