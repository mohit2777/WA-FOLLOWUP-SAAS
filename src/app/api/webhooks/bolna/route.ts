import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

import {
  enqueueAutomationJob,
  markProviderEventFailed,
  recordProviderEvent,
} from "@/lib/automation/jobs";
import { dispatchAutomationJobImmediately } from "@/lib/automation/dispatch";
import {
  verifyAICallingWebhookRequest,
  type AICallingProvider,
} from "@/lib/ai-calling";
import { readBolnaCallId, type BolnaServerMessage } from "@/lib/bolna-events";
import { createCorrelationId, createLogger } from "@/lib/logging";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { enforceRateLimit } from "@/lib/request-security";

function getAuthHeader(req: NextRequest) {
  return (
    req.headers.get("authorization") ||
    req.headers.get("x-bolna-secret") ||
    req.headers.get("x-ai-calling-secret")
  );
}

function readString(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
  }
  return null;
}

function readNestedRecord(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  }
  return {};
}

function buildExternalEventId(message: BolnaServerMessage) {
  const callId = readBolnaCallId(message) || "missing-call";
  const status =
    readString(message, ["status", "call_status", "callStatus"]) || "event";
  const updatedAt =
    readString(message, ["updated_at", "updatedAt", "ended_at", "endedAt"]) ||
    "";

  if (updatedAt) {
    return [callId, status, updatedAt].join(":");
  }

  const fingerprint = crypto
    .createHash("sha1")
    .update(JSON.stringify(message))
    .digest("hex")
    .slice(0, 20);
  return [callId, status, fingerprint].join(":");
}

export async function POST(req: NextRequest) {
  const rateLimitResponse = await enforceRateLimit(
    req,
    "webhook:bolna",
    RATE_LIMITS.webhook
  );
  if (rateLimitResponse) return rateLimitResponse;

  const provider: AICallingProvider = "BOLNA";
  const requestId = createCorrelationId("bolna_webhook");
  const logger = createLogger({
    component: "bolnaWebhook",
    requestId,
  });
  const timer = logger.startTimer("webhooks.bolna.post");
  const rawBody = (await req.json()) as BolnaServerMessage;

  if (!verifyAICallingWebhookRequest(getAuthHeader(req), provider)) {
    logger.warn("webhooks.bolna.unauthorized", {
      hasAuthHeader: Boolean(getAuthHeader(req)),
    });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const providerCallId = readBolnaCallId(rawBody);
  if (!providerCallId) {
    timer.success({ ignored: true, reason: "missing_call_id" });
    return NextResponse.json({ status: "ignored" });
  }

  const metadata = {
    ...readNestedRecord(rawBody, ["metadata"]),
    ...readNestedRecord(rawBody, ["user_data", "userData"]),
    ...readNestedRecord(rawBody, ["context_details", "contextDetails"]),
  };
  const workspaceId =
    readString(metadata, ["workspaceId", "workspace_id"]) || "system";
  const leadId = readString(metadata, ["leadId", "lead_id"]);
  const eventType =
    readString(rawBody, ["status", "call_status", "callStatus"]) || "bolna_event";
  const externalEventId = buildExternalEventId(rawBody);

  const { event, duplicate } = await recordProviderEvent({
    workspaceId,
    provider,
    externalEventId,
    eventType,
    payload: rawBody as any,
  });

  logger.info("webhooks.bolna.providerEventRecorded", {
    workspaceId,
    leadId,
    providerCallId,
    eventType,
    providerEventId: event?.id || null,
    duplicate,
  });

  if (duplicate) {
    timer.success({
      duplicate: true,
      workspaceId,
      leadId,
      providerCallId,
    });
    return NextResponse.json({ status: "duplicate" });
  }

  try {
    const job = await enqueueAutomationJob({
      workspaceId,
      leadId,
      type: "PROCESS_AI_CALL_RESULT",
      payload: {
        provider,
        message: rawBody,
        providerEventId: event?.id || null,
      } as any,
      priority: 25,
      dedupeKey: `bolna-process:${externalEventId}`,
    });

    logger.info("webhooks.bolna.jobQueued", {
      workspaceId,
      leadId,
      providerCallId,
      eventType,
      jobId: job?.id || null,
      providerEventId: event?.id || null,
    });
    const dispatchResult = job
      ? await dispatchAutomationJobImmediately({
          job,
          source: "bolna_webhook_call_result_immediate",
          providerEventId: event?.id || null,
        })
      : {
          provider: "none" as const,
          dispatched: false,
          fallbackUsed: false,
          reason: "job_not_found",
        };
    logger.info("webhooks.bolna.jobDispatchRequested", {
      workspaceId,
      leadId,
      providerCallId,
      eventType,
      jobId: job?.id || null,
      dispatchResult,
    });
    timer.success({
      workspaceId,
      leadId,
      providerCallId,
      eventType,
      jobId: job?.id || null,
      dispatchResult,
    });

    return NextResponse.json({ status: "queued", dispatch: dispatchResult });
  } catch (error) {
    logger.error("webhooks.bolna.queueFailed", error, {
      workspaceId,
      leadId,
      providerCallId,
      eventType,
      providerEventId: event?.id || null,
    });
    if (event?.id) {
      await markProviderEventFailed(event.id, error);
    }
    timer.fail(error, {
      workspaceId,
      leadId,
      providerCallId,
      eventType,
    });
    throw error;
  }
}
