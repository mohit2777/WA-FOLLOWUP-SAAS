import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

import {
  enqueueAutomationJob,
  markProviderEventFailed,
  recordProviderEvent,
} from "@/lib/automation/jobs";
import { dispatchAutomationJobImmediately } from "@/lib/automation/dispatch";
import { createCorrelationId, createLogger } from "@/lib/logging";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { enforceRateLimit } from "@/lib/request-security";
import { verifyVapiRequest } from "@/lib/vapi";
import { type VapiServerMessage } from "@/lib/vapi-events";

function getAuthHeader(req: NextRequest) {
  return req.headers.get("authorization") || req.headers.get("x-vapi-secret");
}

function isTranscriptMessage(message?: VapiServerMessage) {
  return (
    message?.type === "transcript" ||
    Boolean(message?.type?.startsWith("transcript["))
  );
}

function isFinalTranscriptMessage(message?: VapiServerMessage) {
  const transcriptType =
    typeof message?.transcriptType === "string"
      ? message.transcriptType.toLowerCase()
      : "";

  return (
    transcriptType === "final" ||
    Boolean(message?.type?.includes('transcriptType="final"')) ||
    Boolean(message?.type?.includes("transcriptType='final'"))
  );
}

function buildExternalEventId(message: VapiServerMessage) {
  const callId = message.call?.id || "missing-call";

  if (isTranscriptMessage(message)) {
    const transcriptFingerprint = crypto
      .createHash("sha1")
      .update(
        [
          message.transcriptType || "",
          message.role || "",
          message.timestamp || "",
          message.transcript || "",
        ].join("|")
      )
      .digest("hex");

    return [
      callId,
      message.type,
      transcriptFingerprint,
    ]
      .filter(Boolean)
      .join(":");
  }

  return [
    callId,
    message.type,
    message.status || "",
    message.endedReason || "",
    message.call?.endedAt || message.endedAt || "",
  ]
    .filter(Boolean)
    .join(":");
}

export async function POST(req: NextRequest) {
  const rateLimitResponse = await enforceRateLimit(
    req,
    "webhook:vapi",
    RATE_LIMITS.webhook
  );
  if (rateLimitResponse) return rateLimitResponse;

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

  if (isTranscriptMessage(message) && !isFinalTranscriptMessage(message)) {
    timer.success({
      ignored: true,
      reason: "partial_transcript",
      callId: message.call.id,
    });
    return NextResponse.json({ status: "ignored_partial_transcript" });
  }

  const externalEventId = buildExternalEventId(message);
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
    const dispatchResult = job
      ? await dispatchAutomationJobImmediately({
          job,
          source: "vapi_webhook_call_result_immediate",
          providerEventId: event?.id || null,
        })
      : {
          provider: "none" as const,
          dispatched: false,
          fallbackUsed: false,
          reason: "job_not_found",
        };
    logger.info("webhooks.vapi.jobDispatchRequested", {
      workspaceId,
      leadId,
      callId: message.call.id,
      messageType: message.type,
      jobId: job?.id || null,
      dispatchResult,
    });
    timer.success({
      workspaceId,
      leadId,
      callId: message.call.id,
      messageType: message.type,
      jobId: job?.id || null,
      dispatchResult,
    });

    return NextResponse.json({ status: "queued", dispatch: dispatchResult });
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
