import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { RetellClient } from "@/lib/retell";

// GET /api/retell/agents — list agents from Retell
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  });
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const retellConfig = await prisma.retellConfig.findUnique({
    where: { workspaceId: membership.workspaceId },
  });
  if (!retellConfig) {
    return NextResponse.json({ error: "Retell AI not configured. Add your API key first." }, { status: 400 });
  }

  try {
    const client = new RetellClient(retellConfig.apiKey);
    // Use the underlying Retell SDK to list agents
    const agents = await (client as any).client.agent.list();
    return NextResponse.json({
      agents,
      currentAgentId: retellConfig.agentId,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to list agents" }, { status: 500 });
  }
}

// POST /api/retell/agents — create a new Retell agent
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: user.id, role: { in: ["OWNER", "ADMIN"] } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const retellConfig = await prisma.retellConfig.findUnique({
    where: { workspaceId: membership.workspaceId },
  });
  if (!retellConfig) {
    return NextResponse.json({ error: "Retell AI not configured" }, { status: 400 });
  }

  const { agentName, voiceId, prompt } = await req.json();
  if (!agentName) {
    return NextResponse.json({ error: "Agent name is required" }, { status: 400 });
  }

  try {
    const client = new RetellClient(retellConfig.apiKey);
    const agent = await client.createAgent({
      agentName,
      voiceId: voiceId || undefined,
      prompt: prompt || undefined,
    });

    // Set as active agent
    const agentId = (agent as any).agent_id || (agent as any).id;
    await prisma.retellConfig.update({
      where: { workspaceId: membership.workspaceId },
      data: { agentId },
    });

    return NextResponse.json({ success: true, agent });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to create agent" },
      { status: 500 }
    );
  }
}

// PATCH /api/retell/agents — set active agent
export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: user.id, role: { in: ["OWNER", "ADMIN"] } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const { agentId } = await req.json();
  if (!agentId) {
    return NextResponse.json({ error: "agentId is required" }, { status: 400 });
  }

  await prisma.retellConfig.update({
    where: { workspaceId: membership.workspaceId },
    data: { agentId },
  });

  return NextResponse.json({ success: true, agentId });
}
