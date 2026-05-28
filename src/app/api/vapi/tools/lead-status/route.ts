import { NextRequest } from "next/server";

import { executeAICallingToolRequestBody } from "@/lib/ai-calling-tools";
import { handleVapiToolRequest } from "@/lib/services/vapi-tool-handler";
import { getWorkspaceAgentArchitectureForLead } from "@/lib/voice-tool-security";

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
    handleDirectBody: ({ body, workspaceId, leadId }) =>
      executeAICallingToolRequestBody("lead-status", {
        ...readLeadStatusPayload(body),
        workspaceId,
        leadId,
        providerCallId:
          typeof body.providerCallId === "string" ? body.providerCallId : null,
        provider: "VAPI",
      }),
    handleToolCall: ({ args, workspaceId, leadId, providerCallId }) =>
      executeAICallingToolRequestBody("lead-status", {
        ...readLeadStatusPayload(args),
        workspaceId,
        leadId,
        providerCallId,
        provider: "VAPI",
      }),
    toolErrorPrefix: "Lead status update failed",
    toolErrorMessage: (error) =>
      error instanceof Error
        ? `Lead status update failed: ${error.message}`
        : "Lead status update failed.",
  });
}
