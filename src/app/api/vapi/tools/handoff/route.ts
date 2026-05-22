import { NextRequest } from "next/server";

import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import { handleVapiToolRequest } from "@/lib/services/vapi-tool-handler";
import { getWorkspaceAgentArchitectureForLead } from "@/lib/voice-tool-security";

async function requestHumanHandoff(input: {
  workspaceId: string;
  leadId: string;
  reason: string;
  note: string;
}) {
  const handoffReason = mapHandoffReason(input.reason);
  const conversation = await prisma.conversation.findFirst({
    where: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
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
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    status: "HANDOFF_REQUIRED",
    patch: {
      handoffReason,
      replyRequired: false,
      lastAiDecision: {
        source: "vapi_tool",
        tool: "requestHumanHandoff",
        reason: input.reason,
        note: input.note || null,
      },
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "HANDOFF_CHANGED",
    source: "VAPI_TOOL",
    summary: input.note
      ? `Vapi requested human handoff: ${input.note}`
      : `Vapi requested human handoff (${input.reason}).`,
    conversationId: conversation?.id || null,
    details: {
      reason: input.reason,
      handoffReason,
      note: input.note || null,
    },
  });

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "light",
  });

  return {
    success: true,
    handoffReason,
    conversationId: conversation?.id || null,
    message: "Human handoff requested successfully.",
  };
}

function readHandoffPayload(input: Record<string, any>) {
  return {
    reason:
      typeof input.reason === "string" ? input.reason : "customer_requested_human",
    note: typeof input.note === "string" ? input.note.trim() : "",
  };
}

export async function POST(req: NextRequest) {
  return handleVapiToolRequest(req, {
    rateLimitKey: "vapi-tool:handoff",
    toolName: "requestHumanHandoff",
    disabledMessage: "Human handoff tool is disabled for this workspace.",
    prepareContext: ({ workspaceId, leadId }) =>
      getWorkspaceAgentArchitectureForLead(workspaceId, leadId),
    contextErrorMessage: (error, mode) =>
      mode === "direct"
        ? "Lead not found in workspace."
        : error instanceof Error
          ? error.message
          : "Lead not found in workspace.",
    isToolEnabled: (architecture) => architecture.vapiVoice.allowHumanHandoffTool,
    handleDirectBody: ({ body, workspaceId, leadId }) =>
      requestHumanHandoff({
        workspaceId,
        leadId,
        ...readHandoffPayload(body),
      }),
    handleToolCall: ({ args, workspaceId, leadId }) =>
      requestHumanHandoff({
        workspaceId,
        leadId,
        ...readHandoffPayload(args),
      }),
    toolErrorPrefix: "Human handoff failed",
  });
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
