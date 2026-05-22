import { NextRequest } from "next/server";

import {
  formatLeadInteractionMemoryForPrompt,
  getLeadInteractionMemory,
} from "@/lib/lead-interaction-memory";
import { handleVapiToolRequest } from "@/lib/services/vapi-tool-handler";
import { assertLeadBelongsToWorkspace } from "@/lib/voice-tool-security";

const VAPI_MEMORY_FETCH_LIMITS = {
  recentMessageLimit: 28,
  oldestMessageLimit: 4,
  outboundLimit: 6,
  callLimit: 3,
  bookingLimit: 3,
  timelineLimit: 6,
};

const VAPI_MEMORY_FORMAT_LIMITS = {
  recentMessageLimit: 10,
  oldestMessageLimit: 4,
};

async function lookupInteractionMemory(input: {
  workspaceId: string;
  leadId: string;
  query: string;
}) {
  const memory = await getLeadInteractionMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    ...VAPI_MEMORY_FETCH_LIMITS,
  });

  return {
    query: input.query,
    context: formatLeadInteractionMemoryForPrompt(
      memory,
      VAPI_MEMORY_FORMAT_LIMITS
    ),
    totals: memory.totals,
    lastAssistantAction: memory.lastAssistantAction,
    durableMemory: memory.durableMemory,
    latestCall: memory.callLogs[0] || null,
    latestBooking: memory.bookings[0] || null,
  };
}

function readQuery(input: Record<string, any>) {
  return typeof input.query === "string" && input.query.trim()
    ? input.query.trim()
    : "Retrieve prior interaction memory for this lead.";
}

export async function POST(req: NextRequest) {
  return handleVapiToolRequest(req, {
    rateLimitKey: "vapi-tool:interaction-memory",
    toolName: "lookupInteractionMemory",
    useBodyFallbackForToolContext: false,
    prepareContext: async ({ workspaceId, leadId }) => {
      await assertLeadBelongsToWorkspace(workspaceId, leadId);
      return null;
    },
    contextErrorMessage: (error) =>
      error instanceof Error ? error.message : "Lead not found in workspace.",
    handleDirectBody: ({ body, workspaceId, leadId }) =>
      lookupInteractionMemory({
        workspaceId,
        leadId,
        query: readQuery(body),
      }),
    handleToolCall: ({ args, workspaceId, leadId }) =>
      lookupInteractionMemory({
        workspaceId,
        leadId,
        query: readQuery(args),
      }),
    toolErrorPrefix: "Interaction memory lookup failed",
  });
}
