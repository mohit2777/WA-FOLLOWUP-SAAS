import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { checkPlanLimit, getWorkspacePlan } from "@/lib/stripe";
import { createAuditLog } from "@/lib/audit";
import { listKnowledgeOperationsOverview } from "@/lib/services/knowledge";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const knowledgeBases = await listKnowledgeOperationsOverview(
    membership.workspaceId
  );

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

  await createAuditLog({
    workspaceId: membership.workspaceId,
    userId: user.id!,
    action: "knowledge_base.create",
    resource: "knowledge_base",
    resourceId: kb.id,
    details: JSON.stringify({ name: kb.name }),
  });

  return NextResponse.json(kb, { status: 201 });
}
