import { NextRequest, NextResponse } from "next/server";

import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import { verifyVapiRequest } from "@/lib/vapi";
import { getWorkspaceAgentArchitecture } from "@/lib/workspace-profile";

type VapiToolCall = {
  id?: string;
  name?: string;
  arguments?: Record<string, unknown>;
  parameters?: Record<string, unknown>;
};

function getAuthHeader(req: NextRequest) {
  return req.headers.get("authorization") || req.headers.get("x-vapi-secret");
}

export async function POST(req: NextRequest) {
  const expectedSecret = process.env.VAPI_SERVER_SECRET;
  const body = await req.json();

  if (!verifyVapiRequest(getAuthHeader(req), expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const message = body?.message;
  if (message?.type !== "tool-calls") {
    return NextResponse.json({ error: "Unsupported message type" }, { status: 400 });
  }

  const workspaceId = message.call?.metadata?.workspaceId;
  const leadId = message.call?.metadata?.leadId;
  if (!workspaceId || !leadId) {
    return NextResponse.json(
      { error: "workspaceId or leadId missing from call metadata" },
      { status: 400 }
    );
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { metadata: true },
  });
  const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
  const toolCalls: VapiToolCall[] = Array.isArray(message.toolCallList)
    ? message.toolCallList
    : [];
  const results = [];

  for (const toolCall of toolCalls) {
    if (toolCall.name !== "requestHumanHandoff") {
      continue;
    }

    if (!architecture.vapiVoice.allowHumanHandoffTool) {
      results.push({
        name: "requestHumanHandoff",
        toolCallId: toolCall.id,
        result: {
          success: false,
          message: "Human handoff tool is disabled for this workspace.",
        },
      });
      continue;
    }

    const args =
      (toolCall.arguments as Record<string, unknown>) ||
      (toolCall.parameters as Record<string, unknown>) ||
      {};
    const reason =
      typeof args.reason === "string" ? args.reason : "customer_requested_human";
    const note = typeof args.note === "string" ? args.note.trim() : "";
    const handoffReason = mapHandoffReason(reason);

    const conversation = await prisma.conversation.findFirst({
      where: {
        workspaceId,
        leadId,
        channel: "WHATSAPP",
      },
      orderBy: { updatedAt: "desc" },
    });

    if (conversation) {
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { isAiEnabled: false },
      });
    }

    await touchLeadAutomationState({
      workspaceId,
      leadId,
      status: "HANDOFF_REQUIRED",
      patch: {
        handoffReason,
        replyRequired: false,
        lastAiDecision: {
          source: "vapi_tool",
          tool: "requestHumanHandoff",
          reason,
          note: note || null,
        },
      },
    });

    await recordLeadTimelineEvent({
      workspaceId,
      leadId,
      type: "HANDOFF_CHANGED",
      source: "VAPI_TOOL",
      summary: note
        ? `Vapi requested human handoff: ${note}`
        : `Vapi requested human handoff (${reason}).`,
      conversationId: conversation?.id || null,
      details: {
        reason,
        handoffReason,
        note: note || null,
      },
    });

    await refreshLeadMemory({
      workspaceId,
      leadId,
      mode: "light",
    });

    results.push({
      name: "requestHumanHandoff",
      toolCallId: toolCall.id,
      result: {
        success: true,
        handoffReason,
        conversationId: conversation?.id || null,
        message: "Human handoff requested successfully.",
      },
    });
  }

  return NextResponse.json({ results });
}

function mapHandoffReason(reason: string) {
  switch (reason) {
    case "low_confidence":
      return "LOW_CONFIDENCE";
    case "compliance_risk":
      return "COMPLIANCE_RISK";
    case "high_value_lead":
      return "HIGH_VALUE_LEAD";
    case "customer_requested_human":
      return "CUSTOMER_REQUESTED_HUMAN";
    default:
      return "LOW_CONFIDENCE";
  }
}
