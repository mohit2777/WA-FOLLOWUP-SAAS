import { NextRequest, NextResponse } from "next/server";

import {
  formatLeadInteractionMemoryForPrompt,
  getLeadInteractionMemory,
} from "@/lib/lead-interaction-memory";
import { verifyVapiRequest } from "@/lib/vapi";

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
    return NextResponse.json(
      { error: "Unsupported message type" },
      { status: 400 }
    );
  }

  const workspaceId = message.call?.metadata?.workspaceId;
  const leadId = message.call?.metadata?.leadId;
  if (!workspaceId || !leadId) {
    return NextResponse.json(
      { error: "workspaceId or leadId missing from call metadata" },
      { status: 400 }
    );
  }

  const toolCalls: VapiToolCall[] = Array.isArray(message.toolCallList)
    ? message.toolCallList
    : [];
  const results = [];

  for (const toolCall of toolCalls) {
    if (toolCall.name !== "lookupInteractionMemory") {
      continue;
    }

    const args =
      (toolCall.arguments as Record<string, unknown>) ||
      (toolCall.parameters as Record<string, unknown>) ||
      {};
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

    results.push({
      name: "lookupInteractionMemory",
      toolCallId: toolCall.id,
      result: {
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
    });
  }

  return NextResponse.json({ results });
}
