import type { AutomationJob } from "@prisma/client";

import { syncTemplateStatus } from "@/lib/whatsapp-templates";
import {
  bookLeadUsingCalendar,
  executeSequenceNode,
  handleIncomingMessage,
  syncLeadToCrm,
  triggerAICall,
} from "@/lib/services/pipeline";
import { processVapiServerMessage } from "@/lib/vapi-events";

export async function processAutomationJob(job: AutomationJob) {
  const payload = (job.payload || {}) as Record<string, any>;

  switch (job.type) {
    case "PROCESS_INBOUND_MESSAGE":
      return handleIncomingMessage(payload as {
        workspaceId: string;
        leadId: string;
        conversationId: string;
        messageContent: string;
        contactPhone: string;
        contactName?: string;
      });

    case "ADVANCE_SEQUENCE":
      return executeSequenceNode(payload as {
        workspaceId: string;
        enrollmentId: string;
        nodeId: string;
      });

    case "START_VAPI_CALL":
      return triggerAICall(payload as {
        workspaceId: string;
        leadId: string;
        enrollmentId?: string;
      });

    case "PROCESS_VAPI_RESULT":
      return processVapiServerMessage(payload.message);

    case "ATTEMPT_BOOKING":
      return bookLeadUsingCalendar(payload as {
        workspaceId: string;
        leadId: string;
        attendeeName?: string;
        attendeeEmail?: string;
        preferredDate?: string;
        preferredTimeWindow?: string;
        notes?: string;
        title?: string;
        source: "WHATSAPP" | "VAPI" | "MANUAL";
      });

    case "SYNC_TEMPLATE_STATUS":
      if (!payload.templateId) {
        return null;
      }
      return syncTemplateStatus(String(payload.templateId));

    case "CRM_SYNC":
      return syncLeadToCrm(payload as {
        workspaceId: string;
        leadId: string;
        trigger: "qualified" | "booked" | "manual";
      });

    case "RECONCILE_WHATSAPP_MESSAGE":
    case "RECONCILE_VAPI_CALL":
    case "SEND_WHATSAPP_MESSAGE":
    default:
      return null;
  }
}
