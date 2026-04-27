import { NextRequest, NextResponse } from "next/server";

import { markProviderEventFailed, markProviderEventProcessed, recordProviderEvent } from "@/lib/automation/jobs";
import { verifyVapiRequest } from "@/lib/vapi";
import { processVapiServerMessage, type VapiServerMessage } from "@/lib/vapi-events";

function getAuthHeader(req: NextRequest) {
  return req.headers.get("authorization") || req.headers.get("x-vapi-secret");
}

export async function POST(req: NextRequest) {
  const rawBody = await req.json();
  const message = rawBody?.message as VapiServerMessage | undefined;

  if (!verifyVapiRequest(getAuthHeader(req), process.env.VAPI_SERVER_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!message?.call?.id) {
    return NextResponse.json({ status: "ignored" });
  }

  const externalEventId = [
    message.call.id,
    message.type,
    message.status || "",
    message.endedReason || "",
    message.call.endedAt || "",
  ]
    .filter(Boolean)
    .join(":");

  const { event, duplicate } = await recordProviderEvent({
    workspaceId: message.call.metadata?.workspaceId || null,
    provider: "VAPI",
    externalEventId,
    eventType: message.type,
    payload: rawBody,
  });

  if (duplicate) {
    return NextResponse.json({ status: "duplicate" });
  }

  try {
    const result = await processVapiServerMessage(message);
    if (event?.id) {
      await markProviderEventProcessed(event.id);
    }
    return NextResponse.json(result);
  } catch (error) {
    if (event?.id) {
      await markProviderEventFailed(event.id, error);
    }
    throw error;
  }
}
