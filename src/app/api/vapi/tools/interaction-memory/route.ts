import { NextRequest, NextResponse } from "next/server";

import {
  formatLeadInteractionMemoryForPrompt,
  getLeadInteractionMemory,
} from "@/lib/lead-interaction-memory";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { enforceRateLimit } from "@/lib/request-security";
import { verifyVapiRequest } from "@/lib/vapi";
import {
  getVapiToolArgs,
  getVapiContextValue,
  getVapiToolCalls,
  getVapiToolName,
  vapiToolError,
  vapiToolErrorResponse,
  vapiToolResult,
  vapiToolResultsResponse,
} from "@/lib/vapi-tooling";
import { assertLeadBelongsToWorkspace } from "@/lib/voice-tool-security";

function getAuthHeader(req: NextRequest) {
  return req.headers.get("authorization") || req.headers.get("x-vapi-secret");
}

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

export async function POST(req: NextRequest) {
  const rateLimitResponse = await enforceRateLimit(
    req,
    "vapi-tool:interaction-memory",
    RATE_LIMITS.webhook
  );
  if (rateLimitResponse) return rateLimitResponse;

  const expectedSecret = process.env.VAPI_SERVER_SECRET;
  const body = await req.json();

  if (!verifyVapiRequest(getAuthHeader(req), expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (body && body.message?.type !== "tool-calls") {
    const workspaceId = getVapiContextValue(null, [], ["workspaceId"], body);
    const leadId = getVapiContextValue(null, [], ["leadId"], body);
    if (!workspaceId || !leadId) {
      return NextResponse.json(
        { error: "workspaceId or leadId missing from request body" },
        { status: 400 }
      );
    }
    try {
      await assertLeadBelongsToWorkspace(workspaceId, leadId);
    } catch {
      return NextResponse.json(
        { error: "Lead not found in workspace." },
        { status: 404 }
      );
    }

    const query =
      typeof body.query === "string" && body.query.trim()
        ? body.query.trim()
        : "Retrieve prior interaction memory for this lead.";
    const memory = await getLeadInteractionMemory({
      workspaceId,
      leadId,
      ...VAPI_MEMORY_FETCH_LIMITS,
    });

    return NextResponse.json({
      query,
      context: formatLeadInteractionMemoryForPrompt(
        memory,
        VAPI_MEMORY_FORMAT_LIMITS
      ),
      totals: memory.totals,
      lastAssistantAction: memory.lastAssistantAction,
      durableMemory: memory.durableMemory,
      latestCall: memory.callLogs[0] || null,
      latestBooking: memory.bookings[0] || null,
    });
  }

  const message = body?.message;
  if (message?.type !== "tool-calls") {
    return NextResponse.json(
      { error: "Unsupported message type" },
      { status: 400 }
    );
  }

  const toolCalls = getVapiToolCalls(message);
  const workspaceId = getVapiContextValue(message, toolCalls, ["workspaceId"]);
  const leadId = getVapiContextValue(message, toolCalls, ["leadId"]);
  if (!workspaceId || !leadId) {
    return vapiToolErrorResponse(
      toolCalls,
      "lookupInteractionMemory",
      "workspaceId or leadId missing from call metadata"
    );
  }
  try {
    await assertLeadBelongsToWorkspace(workspaceId, leadId);
  } catch (error) {
    return vapiToolErrorResponse(
      toolCalls,
      "lookupInteractionMemory",
      error instanceof Error ? error.message : "Lead not found in workspace."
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
        ...VAPI_MEMORY_FETCH_LIMITS,
      });

      results.push(
        vapiToolResult(
          toolCall,
          {
            query,
            context: formatLeadInteractionMemoryForPrompt(
              memory,
              VAPI_MEMORY_FORMAT_LIMITS
            ),
            totals: memory.totals,
            lastAssistantAction: memory.lastAssistantAction,
            durableMemory: memory.durableMemory,
            latestCall: memory.callLogs[0] || null,
            latestBooking: memory.bookings[0] || null,
          }
        )
      );
    } catch (error) {
      results.push(
        vapiToolError(
          toolCall,
          error instanceof Error
            ? `Interaction memory lookup failed: ${error.message}`
            : "Interaction memory lookup failed."
        )
      );
    }
  }

  return vapiToolResultsResponse(results);
}
