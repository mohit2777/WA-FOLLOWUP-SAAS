import { NextRequest, NextResponse } from "next/server";

import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import { handleVapiToolRequest } from "@/lib/services/vapi-tool-handler";
import { getWorkspaceAgentArchitectureForLead } from "@/lib/voice-tool-security";

const ALLOWED_LEAD_STATUSES = new Set([
  "NEW",
  "QUALIFYING",
  "QUALIFIED",
  "INTERESTED",
  "NOT_INTERESTED",
  "BOOKED",
  "CONVERTED",
  "LOST",
]);

async function updateLeadStatus(input: {
  workspaceId: string;
  leadId: string;
  status: string;
  note: string;
  confidence?: number;
}) {
  if (!ALLOWED_LEAD_STATUSES.has(input.status)) {
    throw new Error(`Unsupported lead status: ${input.status || "missing"}.`);
  }

  await prisma.lead.update({
    where: { id: input.leadId },
    data: {
      status: input.status as
        | "NEW"
        | "QUALIFYING"
        | "QUALIFIED"
        | "INTERESTED"
        | "NOT_INTERESTED"
        | "BOOKED"
        | "CONVERTED"
        | "LOST",
    },
  });

  await touchLeadAutomationState({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    status: mapLeadStatusToAutomationStatus(input.status),
    patch: {
      lastAiConfidence: input.confidence,
      lastAiDecision: {
        source: "vapi_tool",
        tool: "updateLeadStatus",
        status: input.status,
        note: input.note || null,
        confidence: input.confidence ?? null,
      },
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "LEAD_STATUS_UPDATED",
    source: "VAPI_TOOL",
    summary: input.note
      ? `Lead status updated to ${input.status.toLowerCase()}: ${input.note}`
      : `Lead status updated to ${input.status.toLowerCase()} from Vapi tool.`,
    details: {
      status: input.status,
      note: input.note || null,
      confidence: input.confidence ?? null,
    },
  });

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "light",
  });

  return {
    success: true,
    status: input.status,
    message: "Lead status updated successfully.",
  };
}

function readLeadStatusPayload(input: Record<string, any>) {
  return {
    status: typeof input.status === "string" ? input.status.toUpperCase() : "",
    note: typeof input.note === "string" ? input.note.trim() : "",
    confidence:
      typeof input.confidence === "number" ? input.confidence : undefined,
  };
}

export async function POST(req: NextRequest) {
  return handleVapiToolRequest(req, {
    rateLimitKey: "vapi-tool:lead-status",
    toolName: "updateLeadStatus",
    disabledMessage: "Lead status tool is disabled for this workspace.",
    prepareContext: ({ workspaceId, leadId }) =>
      getWorkspaceAgentArchitectureForLead(workspaceId, leadId),
    contextErrorMessage: (error, mode) =>
      mode === "direct"
        ? "Lead not found in workspace."
        : error instanceof Error
          ? error.message
          : "Lead not found in workspace.",
    isToolEnabled: (architecture) => architecture.vapiVoice.allowLeadStatusTool,
    handleDirectBody: async ({ body, workspaceId, leadId }) => {
      const payload = readLeadStatusPayload(body);
      if (!ALLOWED_LEAD_STATUSES.has(payload.status)) {
        return NextResponse.json(
          { error: `Unsupported lead status: ${payload.status || "missing"}.` },
          { status: 400 }
        );
      }
      return updateLeadStatus({
        workspaceId,
        leadId,
        ...payload,
      });
    },
    handleToolCall: ({ args, workspaceId, leadId }) =>
      updateLeadStatus({
        workspaceId,
        leadId,
        ...readLeadStatusPayload(args),
      }),
    toolErrorPrefix: "Lead status update failed",
    toolErrorMessage: (error) =>
      error instanceof Error &&
      error.message.startsWith("Unsupported lead status:")
        ? error.message
        : error instanceof Error
          ? `Lead status update failed: ${error.message}`
          : "Lead status update failed.",
  });
}

function mapLeadStatusToAutomationStatus(status: string) {
  switch (status) {
    case "BOOKED":
    case "CONVERTED":
      return "COMPLETED";
    case "NOT_INTERESTED":
    case "LOST":
      return "STOPPED";
    default:
      return "ACTIVE";
  }
}
