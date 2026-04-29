import { NextRequest, NextResponse } from "next/server";

import {
  enqueueAutomationJob,
  markProviderEventFailed,
  recordProviderEvent,
} from "@/lib/automation/jobs";
import { createCorrelationId, createLogger } from "@/lib/logging";
import { verifyVapiRequest } from "@/lib/vapi";
import { type VapiServerMessage } from "@/lib/vapi-events";

function getAuthHeader(req: NextRequest) {
  return req.headers.get("authorization") || req.headers.get("x-vapi-secret");
}

export async function POST(req: NextRequest) {
  const requestId = createCorrelationId("vapi_webhook");
  const logger = createLogger({
    component: "vapiWebhook",
    requestId,
  });
  const timer = logger.startTimer("webhooks.vapi.post");
  const rawBody = await req.json();
  const message = rawBody?.message as VapiServerMessage | undefined;

  if (!verifyVapiRequest(getAuthHeader(req), process.env.VAPI_SERVER_SECRET)) {
    logger.warn("webhooks.vapi.unauthorized", {
      hasAuthHeader: Boolean(getAuthHeader(req)),
      messageType: message?.type || null,
    });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!message?.call?.id) {
    timer.success({ ignored: true, reason: "missing_call_id" });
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
  const workspaceId =
    typeof message.call.metadata?.workspaceId === "string"
      ? message.call.metadata.workspaceId
      : "system";
  const leadId =
    typeof message.call.metadata?.leadId === "string"
      ? message.call.metadata.leadId
      : null;

  const { event, duplicate } = await recordProviderEvent({
    workspaceId,
    provider: "VAPI",
    externalEventId,
    eventType: message.type,
    payload: rawBody,
  });
  logger.info("webhooks.vapi.providerEventRecorded", {
    workspaceId,
    leadId,
    callId: message.call.id,
    messageType: message.type,
    providerEventId: event?.id || null,
    duplicate,
  });

  if (duplicate) {
    timer.success({
      duplicate: true,
      workspaceId,
      leadId,
      callId: message.call.id,
    });
    return NextResponse.json({ status: "duplicate" });
  }

  try {
    const job = await enqueueAutomationJob({
      workspaceId,
      leadId,
      type: "PROCESS_VAPI_RESULT",
      payload: {
        message,
        providerEventId: event?.id || null,
      } as any,
      priority: message.type === "end-of-call-report" ? 20 : 40,
      dedupeKey: `vapi-process:${externalEventId}`,
    });
    logger.info("webhooks.vapi.jobQueued", {
      workspaceId,
      leadId,
      callId: message.call.id,
      messageType: message.type,
      jobId: job?.id || null,
      providerEventId: event?.id || null,
    });
    timer.success({
      workspaceId,
      leadId,
      callId: message.call.id,
      messageType: message.type,
      jobId: job?.id || null,
    });

    return NextResponse.json({ status: "queued" });
  } catch (error) {
    logger.error("webhooks.vapi.queueFailed", error, {
      workspaceId,
      leadId,
      callId: message.call.id,
      messageType: message.type,
      providerEventId: event?.id || null,
    });
    if (event?.id) {
      await markProviderEventFailed(event.id, error);
    }
    timer.fail(error, {
      workspaceId,
      leadId,
      callId: message.call.id,
      messageType: message.type,
    });
    throw error;
  }
}
