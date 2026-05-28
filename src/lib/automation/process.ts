import type { AutomationJob } from "@prisma/client";

import {
  isInboundMessageJobSuperseded,
  markInboundMessageJobSuperseded,
  markProviderEventFailed,
  markProviderEventProcessed,
} from "@/lib/automation/jobs";
import {
  markAgentTurnTraceRunning,
  recordAgentTurnTraceProgress,
  type AgentTurnTraceProgressStatus,
} from "@/lib/ai/turn-trace";
import { createLogger } from "@/lib/logging";
import { refreshLeadMemory } from "@/lib/automation/memory";
import { handleIncomingMessage } from "@/lib/services/whatsapp-agent";
import { processWhatsAppPostReplyMaintenanceJob } from "@/lib/services/whatsapp-post-reply-maintenance";
import { bookLeadUsingCalendar } from "@/lib/services/booking";
import { executeSequenceNode } from "@/lib/services/sequences";
import { syncLeadToCrm } from "@/lib/services/crm-sync";
import { triggerAICall } from "@/lib/services/vapi-calls";
import { processBolnaServerMessage } from "@/lib/bolna-events";
import { processVapiServerMessage } from "@/lib/vapi-events";
import { syncTemplateStatus } from "@/lib/whatsapp-templates";
import {
  processLeadRoutingEvaluationJob,
  sendDeterministicWhatsAppMessage,
  shouldStartScheduledAICall,
} from "@/lib/services/lead-routing";

const logger = createLogger({ component: "automationProcess" });

export async function processAutomationJob(job: AutomationJob) {
  const payload = (job.payload || {}) as Record<string, any>;
  const timer = logger.startTimer("processAutomationJob", {
    jobId: job.id,
    workspaceId: job.workspaceId,
    leadId: job.leadId,
    type: job.type,
    attempts: job.attempts,
    maxAttempts: job.maxAttempts,
  });

  try {
    let result: unknown = null;

    switch (job.type) {
      case "PROCESS_INBOUND_MESSAGE": {
        const providerEventId =
          typeof payload.providerEventId === "string"
            ? payload.providerEventId
            : null;
        const traceId =
          typeof payload.traceId === "string" ? payload.traceId : null;
        if (traceId) {
          await markAgentTurnTraceRunning({
            traceId,
            automationJobId: job.id,
          });
          await recordAutomationTraceProgress({
            traceId,
            jobId: job.id,
            stage: "worker_received",
            status: "started",
            message: "Automation worker leased the WhatsApp inbound job.",
            details: {
              jobId: job.id,
              jobType: job.type,
              attempts: job.attempts,
              maxAttempts: job.maxAttempts,
              providerEventId,
            },
          });
        }
        if (await isInboundMessageJobSuperseded(job)) {
          await markInboundMessageJobSuperseded({
            job,
            reason: "newer_inbound_message_exists_before_processing",
            source: "automation_process_guard",
          });
          if (providerEventId) {
            await markProviderEventProcessed(providerEventId);
          }
          if (traceId) {
            await recordAutomationTraceProgress({
              traceId,
              jobId: job.id,
              stage: "worker_superseded_guard",
              status: "skipped",
              message:
                "Worker skipped this job because a newer inbound message exists.",
              details: {
                jobId: job.id,
                providerEventId,
              },
            });
          }
          result = { skipped: true, reason: "superseded_by_newer_inbound" };
          break;
        }
        try {
          if (traceId) {
            await recordAutomationTraceProgress({
              traceId,
              jobId: job.id,
              stage: "worker_invoking_whatsapp_agent",
              status: "started",
              message: "Worker is calling the WhatsApp Priya runtime.",
              details: {
                jobId: job.id,
                providerEventId,
              },
            });
          }
          result = await handleIncomingMessage(payload as {
            workspaceId: string;
            leadId: string;
            conversationId: string;
            messageContent: string;
            contactPhone: string;
            contactName?: string;
            traceId?: string;
            inboundExternalMessageId?: string;
            inboundMessageType?: string;
            aiProcessingMode?: string;
          });
          if (providerEventId) {
            await markProviderEventProcessed(providerEventId);
          }
          if (traceId) {
            await recordAutomationTraceProgress({
              traceId,
              jobId: job.id,
              stage: "worker_completed_whatsapp_agent",
              status: "completed",
              message:
                "WhatsApp Priya runtime completed and the provider event was marked processed.",
              details: {
                jobId: job.id,
                providerEventId,
              },
            });
          }
        } catch (error) {
          if (providerEventId) {
            await markProviderEventFailed(providerEventId, error);
          }
          if (traceId) {
            await recordAutomationTraceProgress({
              traceId,
              jobId: job.id,
              stage: "worker_failed_whatsapp_agent",
              status: "failed",
              message:
                "WhatsApp Priya runtime failed; the automation job will retry or dead-letter according to queue policy.",
              details: {
                jobId: job.id,
                providerEventId,
                error: error instanceof Error ? error.message : String(error),
              },
            });
          }
          throw error;
        }
        break;
      }

      case "PROCESS_WHATSAPP_POST_REPLY": {
        const traceId =
          typeof payload.traceId === "string" ? payload.traceId : null;
        try {
          result = await processWhatsAppPostReplyMaintenanceJob(payload);
        } catch (error) {
          await recordAutomationTraceProgress({
            traceId,
            jobId: job.id,
            stage: "post_reply_maintenance_failed",
            status: "failed",
            message:
              "WhatsApp post-reply maintenance failed; the job will retry without sending another WhatsApp reply.",
            details: {
              jobId: job.id,
              error: error instanceof Error ? error.message : String(error),
            },
          });
          throw error;
        }
        break;
      }

      case "ADVANCE_SEQUENCE":
        result = await executeSequenceNode(payload as {
          workspaceId: string;
          enrollmentId: string;
          nodeId: string;
        });
        break;

      case "START_VAPI_CALL":
      case "START_AI_CALL": {
        const callGuard = await shouldStartScheduledAICall(payload);
        if (!callGuard.shouldStart) {
          result = {
            skipped: true,
            reason: callGuard.reason,
          };
          break;
        }
        result = await triggerAICall(payload as {
          workspaceId: string;
          leadId: string;
          enrollmentId?: string;
          force?: boolean;
        });
        break;
      }

      case "APPLY_LEAD_ROUTING":
        result = await processLeadRoutingEvaluationJob(payload);
        break;

      case "PROCESS_VAPI_RESULT": {
        const providerEventId =
          typeof payload.providerEventId === "string"
            ? payload.providerEventId
            : null;

        try {
          result =
            payload.provider === "BOLNA"
              ? await processBolnaServerMessage(payload.message)
              : await processVapiServerMessage(payload.message);
          if (providerEventId) {
            await markProviderEventProcessed(providerEventId);
          }
        } catch (error) {
          if (providerEventId) {
            await markProviderEventFailed(providerEventId, error);
          }
          throw error;
        }
        break;
      }

      case "PROCESS_AI_CALL_RESULT": {
        const providerEventId =
          typeof payload.providerEventId === "string"
            ? payload.providerEventId
            : null;

        try {
          result =
            payload.provider === "BOLNA"
              ? await processBolnaServerMessage(payload.message)
              : await processVapiServerMessage(payload.message);
          if (providerEventId) {
            await markProviderEventProcessed(providerEventId);
          }
        } catch (error) {
          if (providerEventId) {
            await markProviderEventFailed(providerEventId, error);
          }
          throw error;
        }
        break;
      }

      case "ATTEMPT_BOOKING":
        result = await bookLeadUsingCalendar(payload as {
          workspaceId: string;
          leadId: string;
          attendeeName?: string;
          attendeeEmail?: string;
          preferredDate?: string;
          preferredTimeWindow?: string;
          notes?: string;
          title?: string;
          source: "WHATSAPP" | "VAPI" | "BOLNA" | "MANUAL";
        });
        if (job.leadId) {
          await refreshLeadMemory({
            workspaceId: job.workspaceId,
            leadId: job.leadId,
            mode: "light",
          }).catch((err) => {
            logger.warn("processAutomationJob.postBookingMemoryRefreshFailed", {
              jobId: job.id,
              error: err,
            });
          });
        }
        break;

      case "SYNC_TEMPLATE_STATUS":
        result = payload.templateId
          ? await syncTemplateStatus(String(payload.templateId))
          : null;
        break;

      case "SEND_WHATSAPP_MESSAGE":
        result = await sendDeterministicWhatsAppMessage(payload);
        break;

      case "CRM_SYNC":
        result = await syncLeadToCrm(payload as {
          workspaceId: string;
          leadId: string;
          trigger: "qualified" | "booked" | "manual";
        });
        break;

      case "RECONCILE_WHATSAPP_MESSAGE":
      case "RECONCILE_VAPI_CALL":
      default:
        result = null;
    }

    timer.success({
      resultType: result === null ? "null" : typeof result,
    });
    return result;
  } catch (error) {
    timer.fail(error);
    throw error;
  }
}

async function recordAutomationTraceProgress(input: {
  traceId: string | null;
  jobId: string;
  stage: string;
  status: AgentTurnTraceProgressStatus;
  message: string;
  details?: Record<string, unknown>;
}) {
  if (!input.traceId) {
    return;
  }

  await recordAgentTurnTraceProgress({
    traceId: input.traceId,
    stage: input.stage,
    status: input.status,
    message: input.message,
    details: input.details || null,
  }).catch((error) => {
    logger.warn("processAutomationJob.traceProgressFailed", {
      jobId: input.jobId,
      traceId: input.traceId,
      stage: input.stage,
      error,
    });
  });
}
