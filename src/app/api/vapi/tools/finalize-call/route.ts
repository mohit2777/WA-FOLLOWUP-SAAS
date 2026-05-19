import { NextRequest, NextResponse } from "next/server";

import { executeAICallingToolRequestBody } from "@/lib/ai-calling-tools";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { enforceRateLimit } from "@/lib/request-security";
import { verifyVapiRequest } from "@/lib/vapi";
import {
  getVapiContextValue,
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
  const rateLimitResponse = await enforceRateLimit(
    req,
    "vapi-tool:finalize-call",
    RATE_LIMITS.webhook
  );
  if (rateLimitResponse) return rateLimitResponse;

  const expectedSecret = process.env.VAPI_SERVER_SECRET;
  const body = await req.json();

  if (!verifyVapiRequest(getAuthHeader(req), expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (body && body.message?.type !== "tool-calls") {
    const result = await executeAICallingToolRequestBody("finalize-call", {
      ...body,
      provider: "VAPI",
    });
    return NextResponse.json(result);
  }

  const message = body?.message;
  if (message?.type !== "tool-calls") {
    return NextResponse.json({ error: "Unsupported message type" }, { status: 400 });
  }

  const toolCalls = getVapiToolCalls(message);
  const workspaceId = getVapiContextValue(message, toolCalls, ["workspaceId"], body);
  const leadId = getVapiContextValue(message, toolCalls, ["leadId"], body);
  const providerCallId =
    typeof message?.call?.id === "string" ? message.call.id : null;
  if (!workspaceId || !leadId) {
    return vapiToolErrorResponse(
      toolCalls,
      "finalizeAiCallOutcome",
      "workspaceId or leadId missing from call metadata"
    );
  }

  const results = [];

  for (const toolCall of toolCalls) {
    if (getVapiToolName(toolCall) !== "finalizeAiCallOutcome") {
      continue;
    }

    try {
      const args = getVapiToolArgs(toolCall);
      const result = await executeAICallingToolRequestBody("finalize-call", {
        ...args,
        workspaceId,
        leadId,
        providerCallId,
        provider: "VAPI",
      });
      results.push(vapiToolResult(toolCall, result));
    } catch (error) {
      results.push(
        vapiToolError(
          toolCall,
          error instanceof Error
            ? `Call finalization failed: ${error.message}`
            : "Call finalization failed."
        )
      );
    }
  }

  return vapiToolResultsResponse(results);
}
