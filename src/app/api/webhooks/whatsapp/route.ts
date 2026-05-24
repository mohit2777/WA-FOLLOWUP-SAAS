import { NextRequest, NextResponse } from "next/server";

import { getOrCreateActiveConversation } from "@/lib/conversations";
import { prisma } from "@/lib/db";
import {
  AGENT_TRACE_IDS,
  attachAutomationJobToTrace,
  recordAgentTurnTraceDiagnostics,
  recordAgentTurnTraceFailed,
  upsertQueuedAgentTurnTrace,
} from "@/lib/ai/turn-trace";
import { createCorrelationId, createLogger } from "@/lib/logging";
import { WhatsAppClient, WhatsAppWebhookPayload } from "@/lib/whatsapp";
import { normalizeInboundWhatsAppMessage } from "@/lib/whatsapp-inbound";
import { cancelSequencesOnReply } from "@/lib/services/pipeline";
import {
  enqueueAutomationJob,
  markProviderEventFailed,
  markProviderEventProcessed,
  recordProviderEvent,
  supersedePendingInboundMessageJobsForLead,
  touchLeadAutomationState,
} from "@/lib/automation/jobs";
import { kickAutomationQueueProcessing } from "@/lib/automation/runner";
import {
  getAutomationDispatchProvider,
  hasAutomationQueueDispatchSecret,
} from "@/lib/automation/whatsapp-queue-policy";
import { updateOutboundMessageStatus } from "@/lib/automation/outbound";
import {
  recordLeadTimelineEvent,
  refreshLeadMemory,
} from "@/lib/automation/memory";
import {
  dispatchQueuedAutomationJobsWithInngest,
  hasInngestEventDispatchConfig,
  type QueuedAutomationJobForDispatch,
} from "@/lib/inngest/events";
import { ensureWhatsAppTokenRenewalSchema } from "@/lib/production-schema-repair";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { enforceRateLimit } from "@/lib/request-security";

export const maxDuration = 60;

const WHATSAPP_QUEUE_KICK_SOURCE = "whatsapp_webhook_inbound_immediate";
const WHATSAPP_QUEUE_KICK_TIMEOUT_MS = 5000;
const WHATSAPP_READ_RECEIPT_TIMEOUT_MS = 5000;
const WHATSAPP_GRAPH_API_URL = "https://graph.facebook.com/v21.0";

async function recordQueueDispatchFailureDiagnostics(input: {
  logger: ReturnType<typeof createLogger>;
  queuedAiJobCount: number;
  queuedAiJobIds: string[];
  queuedAiTraceIds: string[];
  reason: string;
  errorMessage?: string;
}) {
  input.logger.warn("webhooks.whatsapp.queueDispatchFailureRecorded", {
    queuedAiJobCount: input.queuedAiJobCount,
    reason: input.reason,
    errorMessage: input.errorMessage || null,
    queuedAiJobIds: input.queuedAiJobIds,
    queuedAiTraceIds: input.queuedAiTraceIds,
  });

  await Promise.all(
    input.queuedAiTraceIds.map(async (traceId) => {
      try {
        await recordAgentTurnTraceDiagnostics({
          traceId,
          diagnostics: {
            queueKick: {
              status: "failed",
              source: WHATSAPP_QUEUE_KICK_SOURCE,
              reason: input.reason,
              errorMessage: input.errorMessage || null,
              inlineFallback: "removed",
              workerExpected: true,
              jobIds: input.queuedAiJobIds,
              recordedAt: new Date().toISOString(),
            },
          },
        });
      } catch (error) {
        input.logger.warn("webhooks.whatsapp.queueKickTraceDiagnosticsFailed", {
          traceId,
          error,
        });
      }
    })
  );
}

async function markInboundMessageAsReadSafely(input: {
  accessToken: string;
  phoneNumberId: string;
  messageId: string;
  logger: ReturnType<typeof createLogger>;
  typingIndicator?: boolean;
}) {
  const maxAttempts = 3;
  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
    status: "read",
    message_id: input.messageId,
  };
  if (input.typingIndicator) {
    payload.typing_indicator = { type: "text" };
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch(
        `${WHATSAPP_GRAPH_API_URL}/${input.phoneNumberId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${input.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(WHATSAPP_READ_RECEIPT_TIMEOUT_MS),
        }
      );
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new Error(
          `WhatsApp read receipt failed with ${response.status}: ${body.slice(
            0,
            500
          )}`
        );
      }
      input.logger.info("webhooks.whatsapp.markAsReadSucceeded", {
        messageId: input.messageId,
        attempt,
        typingIndicatorRequested: Boolean(input.typingIndicator),
      });
      return true;
    } catch (error) {
      input.logger.warn("webhooks.whatsapp.markAsReadFailed", {
        messageId: input.messageId,
        attempt,
        maxAttempts,
        typingIndicatorRequested: Boolean(input.typingIndicator),
        error,
      });

      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 350));
      }
    }
  }

  return false;
}

async function refreshLeadMemorySafely(input: {
  workspaceId: string;
  leadId: string;
  logger: ReturnType<typeof createLogger>;
  source: string;
}) {
  try {
    await refreshLeadMemory({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      mode: "light",
    });
  } catch (error) {
    input.logger.warn("webhooks.whatsapp.memoryRefreshSkipped", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      source: input.source,
      error,
    });
  }
}

function collectStatusUpdates(body: WhatsAppWebhookPayload) {
  const updates: Array<{
    phoneNumberId: string;
    id: string;
    status: string;
    timestamp?: string;
    recipientId?: string;
  }> = [];

  for (const entry of body.entry) {
    for (const change of entry.changes) {
      if (change.field !== "messages") continue;
      const value = change.value;
      for (const status of value.statuses || []) {
        updates.push({
          phoneNumberId: value.metadata.phone_number_id,
          id: status.id,
          status: status.status,
          timestamp: status.timestamp,
          recipientId: status.recipient_id,
        });
      }
    }
  }

  return updates;
}

function mapWhatsAppDeliveryStatus(status: string) {
  switch (status) {
    case "delivered":
      return "DELIVERED" as const;
    case "read":
      return "READ" as const;
    case "failed":
      return "FAILED" as const;
    default:
      return "SENT" as const;
  }
}

function verifyWebhookForPhoneId(input: {
  rawBody: string;
  signature: string | null;
  phoneNumberId: string;
  webhookSecret: string | null;
  verifiedPhoneIds: Set<string>;
  rejectedPhoneIds: Set<string>;
  logger: ReturnType<typeof createLogger>;
}) {
  if (input.rejectedPhoneIds.has(input.phoneNumberId)) {
    return false;
  }

  if (input.verifiedPhoneIds.has(input.phoneNumberId)) {
    return true;
  }

  if (!input.webhookSecret) {
    input.logger.error("webhooks.whatsapp.signatureRejected", undefined, {
      reason: "missing_webhook_secret",
    });
    input.rejectedPhoneIds.add(input.phoneNumberId);
    return false;
  }

  if (!input.signature) {
    input.logger.error("webhooks.whatsapp.signatureRejected", undefined, {
      reason: "missing_signature",
    });
    input.rejectedPhoneIds.add(input.phoneNumberId);
    return false;
  }

  const isValid = WhatsAppClient.verifyWebhookSignature(
    input.rawBody,
    input.signature,
    input.webhookSecret
  );
  if (!isValid) {
    input.logger.error("webhooks.whatsapp.signatureRejected", undefined, {
      reason: "invalid_signature",
    });
    input.rejectedPhoneIds.add(input.phoneNumberId);
    return false;
  }

  input.verifiedPhoneIds.add(input.phoneNumberId);
  input.logger.debug("webhooks.whatsapp.signatureVerified");
  return true;
}

export async function GET(req: NextRequest) {
  const rateLimitResponse = await enforceRateLimit(
    req,
    "webhook:whatsapp-verify",
    RATE_LIMITS.webhook
  );
  if (rateLimitResponse) return rateLimitResponse;

  const requestId = createCorrelationId("wa_verify");
  const logger = createLogger({
    component: "whatsappWebhook",
    requestId,
  });

  const searchParams = req.nextUrl.searchParams;
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token && challenge) {
    const appVerifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
    if (appVerifyToken && token === appVerifyToken) {
      return new NextResponse(challenge, { status: 200 });
    }

    let config: { id: string; workspaceId: string } | null = null;
    try {
      config = await prisma.whatsAppConfig.findFirst({
        where: { verifyToken: token },
        select: { id: true, workspaceId: true },
      });
    } catch (error) {
      logger.error("webhooks.whatsapp.verifyTokenLookupFailed", error);
      return new NextResponse("Webhook verification unavailable", {
        status: 503,
      });
    }

    if (config) {
      logger.info("webhooks.whatsapp.verifyTokenAccepted", {
        workspaceId: config.workspaceId,
        configId: config.id,
      });
      return new NextResponse(challenge, { status: 200 });
    }
  }

  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(req: NextRequest) {
  const rateLimitResponse = await enforceRateLimit(
    req,
    "webhook:whatsapp",
    RATE_LIMITS.webhook
  );
  if (rateLimitResponse) return rateLimitResponse;

  await ensureWhatsAppTokenRenewalSchema();

  const requestId = createCorrelationId("wa_webhook");
  const logger = createLogger({
    component: "whatsappWebhook",
    requestId,
  });
  const timer = logger.startTimer("webhooks.whatsapp.post");

  try {
    const rawBody = await req.text();
    const body: WhatsAppWebhookPayload = JSON.parse(rawBody);

    logger.info("webhooks.whatsapp.payloadReceived", {
      object: body.object,
      entryCount: body.entry?.length || 0,
    });

    if (body.object !== "whatsapp_business_account") {
      timer.success({ ignored: true, reason: "unexpected_object" });
      return NextResponse.json({ status: "ignored" });
    }

    const parsedMessages = WhatsAppClient.parseWebhook(body);
    const statusUpdates = collectStatusUpdates(body);

    logger.info("webhooks.whatsapp.parsed", {
      parsedMessageCount: parsedMessages.length,
      statusUpdateCount: statusUpdates.length,
    });

    const signature = req.headers.get("x-hub-signature-256");
    const verifiedPhoneIds = new Set<string>();
    const rejectedPhoneIds = new Set<string>();
    let queuedAiJobCount = 0;
    const queuedAiJobIds: string[] = [];
    const queuedAiTraceIds: string[] = [];
    const queuedAiJobs: QueuedAutomationJobForDispatch[] = [];

    for (const statusUpdate of statusUpdates) {
      if (rejectedPhoneIds.has(statusUpdate.phoneNumberId)) continue;

      const waConfig = await prisma.whatsAppConfig.findFirst({
        where: {
          phoneNumberId: statusUpdate.phoneNumberId,
          isActive: true,
        },
      });

      if (!waConfig) continue;

      const statusLogger = logger.child({
        workspaceId: waConfig.workspaceId,
        phoneNumberId: statusUpdate.phoneNumberId,
        externalMessageId: statusUpdate.id,
      });

      if (
        !verifyWebhookForPhoneId({
          rawBody,
          signature,
          phoneNumberId: statusUpdate.phoneNumberId,
          webhookSecret: waConfig.webhookSecret,
          verifiedPhoneIds,
          rejectedPhoneIds,
          logger: statusLogger,
        })
      ) {
        continue;
      }

      const providerEvent = await recordProviderEvent({
        workspaceId: waConfig.workspaceId,
        provider: "WHATSAPP",
        externalEventId: `${statusUpdate.id}:${statusUpdate.status}:${
          statusUpdate.timestamp || ""
        }`,
        eventType: `status:${statusUpdate.status}`,
        payload: statusUpdate,
      });

      if (providerEvent.duplicate) {
        statusLogger.debug("webhooks.whatsapp.statusUpdate.duplicate", {
          rawStatus: statusUpdate.status,
        });
        continue;
      }

      try {
        const mappedStatus = mapWhatsAppDeliveryStatus(statusUpdate.status);
        if (mappedStatus !== "SENT") {
          await updateOutboundMessageStatus(
            statusUpdate.id,
            mappedStatus,
            statusUpdate.timestamp
              ? new Date(Number(statusUpdate.timestamp) * 1000)
              : undefined
          );
        }

        statusLogger.info("webhooks.whatsapp.statusUpdate.processed", {
          rawStatus: statusUpdate.status,
          mappedStatus,
          providerEventId: providerEvent.event?.id || null,
        });

        if (providerEvent.event?.id) {
          await markProviderEventProcessed(providerEvent.event.id);
        }
      } catch (error) {
        statusLogger.error("webhooks.whatsapp.statusUpdate.failed", error, {
          rawStatus: statusUpdate.status,
          providerEventId: providerEvent.event?.id || null,
        });
        if (providerEvent.event?.id) {
          await markProviderEventFailed(providerEvent.event.id, error);
        }
      }
    }

    for (const parsed of parsedMessages) {
      if (!parsed.message) continue;
      if (rejectedPhoneIds.has(parsed.phoneNumberId)) continue;

      const waConfig = await prisma.whatsAppConfig.findFirst({
        where: {
          phoneNumberId: parsed.phoneNumberId,
          isActive: true,
        },
        include: { workspace: true },
      });

      if (!waConfig) continue;

      const messageLogger = logger.child({
        workspaceId: waConfig.workspaceId,
        phoneNumberId: parsed.phoneNumberId,
        externalMessageId: parsed.message.id,
      });
      const messageTimer = messageLogger.startTimer(
        "webhooks.whatsapp.inboundMessage",
        {
          messageType: parsed.message.type,
          hasContactName: Boolean(parsed.contactName),
        }
      );

      if (
        !verifyWebhookForPhoneId({
          rawBody,
          signature,
          phoneNumberId: parsed.phoneNumberId,
          webhookSecret: waConfig.webhookSecret,
          verifiedPhoneIds,
          rejectedPhoneIds,
          logger: messageLogger,
        })
      ) {
        messageTimer.fail(new Error("WhatsApp webhook signature rejected"));
        continue;
      }

      const workspaceId = waConfig.workspaceId;
      const contactPhone = parsed.contactPhone!;
      const normalizedMessage = normalizeInboundWhatsAppMessage(parsed.message);
      const isTextMessage = normalizedMessage.messageType === "text";
      const readReceiptMarked = await markInboundMessageAsReadSafely({
        accessToken: waConfig.accessToken,
        phoneNumberId: waConfig.phoneNumberId,
        messageId: parsed.message.id,
        logger: messageLogger,
        typingIndicator: normalizedMessage.shouldDispatchToAi,
      });
      messageLogger.info("webhooks.whatsapp.inboundReadReceiptRequested", {
        messageType: normalizedMessage.messageType,
        readReceiptMarked,
        typingIndicatorRequested: normalizedMessage.shouldDispatchToAi,
      });
      const providerEvent = await recordProviderEvent({
        workspaceId,
        provider: "WHATSAPP",
        externalEventId: parsed.message.id,
        eventType: `message:${parsed.message.type || "unknown"}`,
        payload: JSON.parse(JSON.stringify(parsed)),
      });

      if (providerEvent.duplicate) {
        messageLogger.debug("webhooks.whatsapp.inboundMessage.duplicate");
        continue;
      }

      let providerEventProcessDeferred = false;

      let lead = await prisma.lead.findUnique({
        where: {
          workspaceId_whatsappPhone: { workspaceId, whatsappPhone: contactPhone },
        },
      });

      if (!lead) {
        lead = await prisma.lead.create({
          data: {
            workspaceId,
            whatsappPhone: contactPhone,
            whatsappName: parsed.contactName,
            status: "NEW",
          },
        });
        messageLogger.info("webhooks.whatsapp.leadCreated", {
          leadId: lead.id,
        });
      }

      const conversation = await getOrCreateActiveConversation({
        workspaceId,
        leadId: lead.id,
        channel: "WHATSAPP",
        isAiEnabled: true,
      });

      const existingMessage = await prisma.message.findUnique({
        where: { whatsappMsgId: parsed.message.id },
        select: { id: true },
      });

      if (!existingMessage) {
        const savedMessage = await prisma.message.create({
          data: {
            conversationId: conversation.id,
            role: "USER",
            content: normalizedMessage.displayText,
            whatsappMsgId: parsed.message.id,
            metadata: isTextMessage
              ? undefined
              : {
                  ...(normalizedMessage.metadata || {}),
                  rawMessage: JSON.parse(JSON.stringify(parsed.message)),
                  originalMessageType: parsed.message.type || "unknown",
                  aiDispatchEligible: normalizedMessage.shouldDispatchToAi,
                  aiProcessingMode: normalizedMessage.aiProcessingMode,
                },
          },
        });

        messageLogger.info("webhooks.whatsapp.messageStored", {
          leadId: lead.id,
          conversationId: conversation.id,
          savedMessageId: savedMessage.id,
          contentLength: normalizedMessage.displayText.length,
          aiDispatchEligible: normalizedMessage.shouldDispatchToAi,
          aiProcessingMode: normalizedMessage.aiProcessingMode,
        });

        await prisma.conversation.update({
          where: { id: conversation.id },
          data: { updatedAt: savedMessage.createdAt },
        });

        await recordLeadTimelineEvent({
          workspaceId,
          leadId: lead.id,
          type: "INBOUND_MESSAGE",
          source: "WHATSAPP",
          summary: isTextMessage
            ? "Inbound WhatsApp text message received from lead."
            : `Inbound WhatsApp ${String(
                parsed.message.type || "unknown"
              ).toLowerCase()} message received from lead.`,
          conversationId: conversation.id,
          messageId: savedMessage.id,
          occurredAt: savedMessage.createdAt,
          details: {
            whatsappMsgId: parsed.message.id,
            contentPreview: normalizedMessage.displayText.slice(0, 280),
            contactPhone,
            messageType: parsed.message.type || "unknown",
            aiDispatchEligible: normalizedMessage.shouldDispatchToAi,
            aiProcessingMode: normalizedMessage.aiProcessingMode,
          },
        });
      }

      const cancelledSequenceCount = await cancelSequencesOnReply(
        workspaceId,
        lead.id
      );
      const inboundAutomationStatus = conversation.isAiEnabled
        ? "ACTIVE"
        : "HANDOFF_REQUIRED";
      await touchLeadAutomationState({
        workspaceId,
        leadId: lead.id,
        status: inboundAutomationStatus,
        patch: {
          lastInboundAt: new Date(),
          replyRequired: !conversation.isAiEnabled,
          handoffReason: conversation.isAiEnabled
            ? null
            : "CUSTOMER_REQUESTED_HUMAN",
        },
      });

      messageLogger.info("webhooks.whatsapp.inboundMarkedRead", {
        leadId: lead.id,
        conversationId: conversation.id,
        messageType: normalizedMessage.messageType,
        readReceiptMarked,
        typingIndicatorRequested: normalizedMessage.shouldDispatchToAi,
        aiReplyQueued:
          conversation.isAiEnabled && normalizedMessage.shouldDispatchToAi,
      });

      messageLogger.info("webhooks.whatsapp.replyStateUpdated", {
        leadId: lead.id,
        conversationId: conversation.id,
        cancelledSequenceCount,
        aiEnabled: conversation.isAiEnabled,
        automationStatus: inboundAutomationStatus,
        replyRequired: !conversation.isAiEnabled,
        messageType: parsed.message.type || "unknown",
      });

      if (conversation.isAiEnabled) {
        if (normalizedMessage.shouldDispatchToAi) {
          const traceDedupeKey = `whatsapp-inbound:${parsed.message.id}`;
          const trace = await upsertQueuedAgentTurnTrace({
            workspaceId,
            leadId: lead.id,
            conversationId: conversation.id,
            agentId: AGENT_TRACE_IDS.WHATSAPP_QUALIFICATION,
            channel: "WHATSAPP",
            triggerSource: "WHATSAPP_WEBHOOK",
            dedupeKey: traceDedupeKey,
            providerEventId: providerEvent.event?.id || null,
            inboundExternalMessageId: parsed.message.id,
            messageContent: normalizedMessage.aiText,
            diagnostics: {
              inboundMessageType: normalizedMessage.messageType,
              aiProcessingMode: normalizedMessage.aiProcessingMode,
              sourceMessageRole: "USER",
            },
          });

          try {
            const job = await enqueueAutomationJob({
              workspaceId,
              leadId: lead.id,
              type: "PROCESS_INBOUND_MESSAGE",
              payload: {
                workspaceId,
                leadId: lead.id,
                conversationId: conversation.id,
                messageContent: normalizedMessage.aiText,
                contactPhone,
                contactName: parsed.contactName,
                providerEventId: providerEvent.event?.id || null,
                inboundExternalMessageId: parsed.message.id,
                inboundMessageType: normalizedMessage.messageType,
                aiProcessingMode: normalizedMessage.aiProcessingMode,
                traceId: trace.id,
              } as any,
              priority: 10,
              maxAttempts: 8,
              dedupeKey: traceDedupeKey,
            });
            await attachAutomationJobToTrace(trace.id, job?.id || null);
            if (job) {
              await supersedePendingInboundMessageJobsForLead({
                workspaceId,
                leadId: lead.id,
                keepJobId: job.id,
                keepTraceId: trace.id,
                source: "whatsapp_webhook_new_inbound",
              });
            }

            providerEventProcessDeferred = true;
            if (job) {
              queuedAiJobCount += 1;
              queuedAiJobIds.push(job.id);
              queuedAiTraceIds.push(trace.id);
              queuedAiJobs.push({
                jobId: job.id,
                workspaceId,
                leadId: lead.id,
                type: job.type,
                traceId: trace.id,
                providerEventId: providerEvent.event?.id || null,
                inboundExternalMessageId: parsed.message.id,
              });
            }
            messageLogger.info("webhooks.whatsapp.aiQueued", {
              leadId: lead.id,
              conversationId: conversation.id,
              jobId: job?.id || null,
              traceId: trace.id,
              messageType: normalizedMessage.messageType,
              aiProcessingMode: normalizedMessage.aiProcessingMode,
            });

            await recordLeadTimelineEvent({
              workspaceId,
              leadId: lead.id,
              type: "AUTOMATION_STATE_UPDATED",
              source: "WHATSAPP_AI_QUEUE",
              summary: "Inbound WhatsApp message queued for AI processing.",
              conversationId: conversation.id,
              details: {
                jobId: job?.id || null,
                traceId: trace.id,
                inboundExternalMessageId: parsed.message.id,
                messageType: normalizedMessage.messageType,
                aiProcessingMode: normalizedMessage.aiProcessingMode,
              },
            });

          } catch (error) {
            await recordAgentTurnTraceFailed({
              traceId: trace.id,
              errorStage: "queue_enqueue",
              error,
              diagnostics: {
                inboundMessageType: normalizedMessage.messageType,
                aiProcessingMode: normalizedMessage.aiProcessingMode,
              },
            }).catch(() => {});
            if (providerEvent.event?.id) {
              await markProviderEventFailed(providerEvent.event.id, error);
            }
            messageTimer.fail(error, {
              leadId: lead.id,
              conversationId: conversation.id,
              messageType: normalizedMessage.messageType,
            });
            continue;
          }
        } else {
          await refreshLeadMemorySafely({
            workspaceId,
            leadId: lead.id,
            logger: messageLogger,
            source: "ai_enabled_non_dispatchable",
          });
          messageLogger.info("webhooks.whatsapp.inboundStoredWithoutAiDispatch", {
            leadId: lead.id,
            conversationId: conversation.id,
            messageType: normalizedMessage.messageType,
            aiDispatchEligible: normalizedMessage.shouldDispatchToAi,
            aiProcessingMode: normalizedMessage.aiProcessingMode,
          });
        }
      } else if (!isTextMessage) {
        await refreshLeadMemorySafely({
          workspaceId,
          leadId: lead.id,
          logger: messageLogger,
          source: "human_mode_non_text",
        });
        messageLogger.info("webhooks.whatsapp.nonTextInboundStored", {
          leadId: lead.id,
          conversationId: conversation.id,
          messageType: normalizedMessage.messageType,
          aiDispatchEligible: normalizedMessage.shouldDispatchToAi,
          aiProcessingMode: normalizedMessage.aiProcessingMode,
        });
      } else {
        await refreshLeadMemorySafely({
          workspaceId,
          leadId: lead.id,
          logger: messageLogger,
          source: "human_mode_text",
        });
        messageLogger.info("webhooks.whatsapp.aiDispatchSkippedHumanMode", {
          leadId: lead.id,
          conversationId: conversation.id,
          aiEnabled: conversation.isAiEnabled,
          aiDispatchEligible: normalizedMessage.shouldDispatchToAi,
          aiProcessingMode: normalizedMessage.aiProcessingMode,
        });
      }

      if (providerEvent.event?.id && !providerEventProcessDeferred) {
        await markProviderEventProcessed(providerEvent.event.id);
      }

      messageTimer.success({
        leadId: lead.id,
        conversationId: conversation.id,
        providerEventProcessDeferred,
      });
    }

    if (queuedAiJobIds.length > 0) {
      const dispatchProvider = getAutomationDispatchProvider();
      let shouldKickCronQueue = dispatchProvider !== "inngest";

      if (dispatchProvider === "inngest") {
        if (!hasInngestEventDispatchConfig()) {
          const error = new Error(
            "INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY are required when AUTOMATION_DISPATCH_PROVIDER=inngest."
          );
          logger.error("webhooks.whatsapp.inngestDispatchMisconfigured", error, {
            queuedAiJobCount,
            queuedAiJobIds,
            queuedAiTraceIds,
          });
          await recordQueueDispatchFailureDiagnostics({
            logger,
            queuedAiJobCount,
            queuedAiJobIds,
            queuedAiTraceIds,
            reason: "missing_inngest_config",
            errorMessage: error.message,
          });
          shouldKickCronQueue = hasAutomationQueueDispatchSecret();
          if (!shouldKickCronQueue) {
            timer.fail(error, {
              queuedAiJobCount,
              queuedAiJobIds,
            });
            return NextResponse.json({ status: "error" }, { status: 503 });
          }
        } else {
          try {
            await dispatchQueuedAutomationJobsWithInngest({
              jobs: queuedAiJobs,
              source: WHATSAPP_QUEUE_KICK_SOURCE,
            });
            logger.info("webhooks.whatsapp.inngestJobsDispatched", {
              queuedAiJobCount,
              queuedAiJobIds,
              queuedAiTraceIds,
            });
          } catch (error) {
            logger.error("webhooks.whatsapp.inngestDispatchFailed", error, {
              queuedAiJobCount,
              queuedAiJobIds,
              queuedAiTraceIds,
            });
            await recordQueueDispatchFailureDiagnostics({
              logger,
              queuedAiJobCount,
              queuedAiJobIds,
              queuedAiTraceIds,
              reason: "inngest_dispatch_failed",
              errorMessage:
                error instanceof Error ? error.message : String(error),
            });
            shouldKickCronQueue = hasAutomationQueueDispatchSecret();
            if (!shouldKickCronQueue) {
              timer.fail(error, {
                queuedAiJobCount,
                queuedAiJobIds,
              });
              return NextResponse.json({ status: "error" }, { status: 503 });
            }
          }
        }
      }

      if (shouldKickCronQueue && !hasAutomationQueueDispatchSecret()) {
        const error = new Error(
          "CRON_SECRET is required to dispatch queued WhatsApp AI jobs."
        );
        logger.error("webhooks.whatsapp.queueDispatchMisconfigured", error, {
          queuedAiJobCount,
          queuedAiJobIds,
          queuedAiTraceIds,
        });
        await recordQueueDispatchFailureDiagnostics({
          logger,
          queuedAiJobCount,
          queuedAiJobIds,
          queuedAiTraceIds,
          reason: "missing_cron_secret",
          errorMessage: error.message,
        });
        timer.fail(error, {
          queuedAiJobCount,
          queuedAiJobIds,
        });
        return NextResponse.json({ status: "error" }, { status: 503 });
      }

      if (shouldKickCronQueue) {
        void kickAutomationQueueProcessing({
          limit: queuedAiJobIds.length,
          source: WHATSAPP_QUEUE_KICK_SOURCE,
          timeoutMs: WHATSAPP_QUEUE_KICK_TIMEOUT_MS,
        })
          .then(async (kicked) => {
            if (kicked) return;
            await recordQueueDispatchFailureDiagnostics({
              logger,
              queuedAiJobCount,
              queuedAiJobIds,
              queuedAiTraceIds,
              reason:
                dispatchProvider === "inngest"
                  ? "inngest_fallback_queue_kick_failed"
                  : "queue_kick_failed",
            });
          })
          .catch(async (error) => {
            logger.error("webhooks.whatsapp.queueKickUnexpectedFailure", error, {
              queuedAiJobCount,
              queuedAiJobIds,
              queuedAiTraceIds,
            });
            await recordQueueDispatchFailureDiagnostics({
              logger,
              queuedAiJobCount,
              queuedAiJobIds,
              queuedAiTraceIds,
              reason:
                dispatchProvider === "inngest"
                  ? "inngest_fallback_queue_kick_error"
                  : "queue_kick_error",
              errorMessage:
                error instanceof Error ? error.message : String(error),
            });
          });
      }
    }

    timer.success({
      parsedMessageCount: parsedMessages.length,
      statusUpdateCount: statusUpdates.length,
      verifiedPhoneCount: verifiedPhoneIds.size,
      rejectedPhoneCount: rejectedPhoneIds.size,
      queuedAiJobCount,
    });
    return NextResponse.json({ status: "ok" });
  } catch (error) {
    timer.fail(error);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
}
