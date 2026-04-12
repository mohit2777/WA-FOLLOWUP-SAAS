import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { checkPlanLimit, getWorkspacePlan } from "@/lib/stripe";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const knowledgeBases = await prisma.knowledgeBase.findMany({
    where: { workspaceId: membership.workspaceId },
    include: {
      documents: {
        select: { id: true, title: true, sourceType: true, status: true, chunkCount: true, createdAt: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json(knowledgeBases);
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const { name } = await req.json();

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
    },
  });

  return NextResponse.json(kb, { status: 201 });
}
