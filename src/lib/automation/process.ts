import type { AutomationJob } from "@prisma/client";

import {
  isInboundMessageJobSuperseded,
  markInboundMessageJobSuperseded,
  markProviderEventFailed,
  markProviderEventProcessed,
} from "@/lib/automation/jobs";
import { markAgentTurnTraceRunning } from "@/lib/ai/turn-trace";
import { createLogger } from "@/lib/logging";
import { refreshLeadMemory } from "@/lib/automation/memory";
import { handleIncomingMessage } from "@/lib/services/whatsapp-agent";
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
          result = { skipped: true, reason: "superseded_by_newer_inbound" };
          break;
        }
        try {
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
        } catch (error) {
          if (providerEventId) {
            await markProviderEventFailed(providerEventId, error);
          }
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
