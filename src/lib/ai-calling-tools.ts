import { NextRequest, NextResponse } from "next/server";

import { verifyAICallingToolRequest } from "@/lib/ai-calling";
import {
  executeAICallingToolOperation,
  type AICallingToolName,
} from "@/lib/services/ai-calling-tool-operations";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { enforceRateLimit } from "@/lib/request-security";

export type { AICallingToolName };

export async function handleAICallingToolRequest(
  req: NextRequest,
  toolName: AICallingToolName
) {
  const rateLimitResponse = await enforceRateLimit(
    req,
    `ai-calling-tool:${toolName}`,
    RATE_LIMITS.webhook
  );
  if (rateLimitResponse) return rateLimitResponse;

  const body = await req.json();

  if (!verifyAICallingToolRequest(getAuthHeader(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json(await executeAICallingToolRequestBody(toolName, body));
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Tool execution failed",
      },
      { status: 400 }
    );
  }
}

export async function executeAICallingToolRequestBody(
  toolName: AICallingToolName,
  body: unknown
) {
  return executeAICallingToolOperation(toolName, body);
}

function getAuthHeader(req: NextRequest) {
  return (
    req.headers.get("authorization") ||
    req.headers.get("x-ai-calling-secret") ||
    req.headers.get("x-vapi-secret") ||
    req.headers.get("x-bolna-secret")
  );
}
