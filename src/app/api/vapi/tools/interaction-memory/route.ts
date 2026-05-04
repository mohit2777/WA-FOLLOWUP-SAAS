import { NextRequest, NextResponse } from "next/server";

import {
  formatLeadInteractionMemoryForPrompt,
  getLeadInteractionMemory,
} from "@/lib/lead-interaction-memory";
import { verifyVapiRequest } from "@/lib/vapi";
import {
  getVapiToolArgs,
  getVapiToolCalls,
  getVapiToolName,
  vapiToolError,
  vapiToolErrorResponse,
  vapiToolResult,
  vapiToolResultsResponse,
} from "@/lib/vapi-tooling";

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
    return NextResponse.json(
      { error: "Unsupported message type" },
      { status: 400 }
    );
  }

  const workspaceId = message.call?.metadata?.workspaceId;
  const leadId = message.call?.metadata?.leadId;
  const toolCalls = getVapiToolCalls(message);
  if (!workspaceId || !leadId) {
    return vapiToolErrorResponse(
      toolCalls,
      "lookupInteractionMemory",
      "workspaceId or leadId missing from call metadata"
    );
  }

  const results = [];

  for (const toolCall of toolCalls) {
    if (getVapiToolName(toolCall) !== "lookupInteractionMemory") {
      continue;
    }

    try {
      const args = getVapiToolArgs(toolCall);
      const query =
        typeof args.query === "string" && args.query.trim()
          ? args.query.trim()
          : "Retrieve prior interaction memory for this lead.";

      const memory = await getLeadInteractionMemory({
        workspaceId,
        leadId,
        recentMessageLimit: 60,
        oldestMessageLimit: 12,
        outboundLimit: 15,
        callLimit: 8,
        bookingLimit: 8,
        timelineLimit: 15,
      });

      results.push(
        vapiToolResult(
          toolCall,
          {
            query,
            context: formatLeadInteractionMemoryForPrompt(memory, {
              recentMessageLimit: 20,
              oldestMessageLimit: 8,
            }),
            totals: memory.totals,
            lastAssistantAction: memory.lastAssistantAction,
            durableMemory: memory.durableMemory,
            latestCall: memory.callLogs[0] || null,
            latestBooking: memory.bookings[0] || null,
          },
          "lookupInteractionMemory"
        )
      );
    } catch (error) {
      results.push(
        vapiToolError(
          toolCall,
          error instanceof Error
            ? `Interaction memory lookup failed: ${error.message}`
            : "Interaction memory lookup failed.",
          "lookupInteractionMemory"
        )
      );
    }
  }

  return vapiToolResultsResponse(results);
}
