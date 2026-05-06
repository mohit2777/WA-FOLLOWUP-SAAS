/**
 * Vapi Call Service — handles triggering AI voice calls via Vapi.
 * Extracted from pipeline.ts for module separation.
 */

import { prisma } from "@/lib/db";
import { buildUnifiedContext } from "@/lib/ai/context";
import {
  buildOutboundAssistantOverrides,
  createVapiCall,
  provisionWorkspaceVapiAssistant,
} from "@/lib/vapi";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceVapiManagementMode,
} from "@/lib/workspace-profile";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "vapiCalls" });

export type TriggerAICallResult = Record<string, unknown> & {
  id: string;
  leadFlow: {
    provider: "VAPI";
    providerCallId: string;
    callLogId: string;
    status: string;
    assistantId: string;
    phoneNumberId: string;
    workspaceId: string;
    leadId: string;
    conversationId: string | null;
    enrollmentId: string | null;
  };
};

export function getAppBaseUrl() {
  return (
    process.env.APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

function readVapiCallStringField(
  call: unknown,
  fields: string[]
): string | null {
  if (!call || typeof call !== "object") return null;
  const record = call as Record<string, unknown>;
  for (const field of fields) {
    const value = record[field];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return null;
}

function readVapiProviderCallId(call: unknown) {
  return readVapiCallStringField(call, ["id", "call_id", "callId"]);
}

function readVapiCallStatus(call: unknown) {
  return readVapiCallStringField(call, ["status"]) || "initiated";
}

export async function triggerAICall(data: {
  workspaceId: string;
  leadId: string;
  enrollmentId?: string;
}): Promise<TriggerAICallResult> {
  const { workspaceId, leadId } = data;
  const timer = logger.startTimer("triggerAICall", {
    workspaceId,
    leadId,
    enrollmentId: data.enrollmentId || null,
  });

  const [workspace, vapiConfig, lead] = await Promise.all([
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true, metadata: true },
    }),
    prisma.vapiConfig.findUnique({ where: { workspaceId } }),
    prisma.lead.findUnique({ where: { id: leadId } }),
  ]);

  if (!workspace) {
    const error = new Error("Workspace not found");
    timer.fail(error);
    throw error;
  }
  if (!lead) {
    const error = new Error("Lead not found");
    timer.fail(error);
    throw error;
  }
  const architecture = getWorkspaceAgentArchitecture(workspace.metadata);
  if (!vapiConfig?.isActive) {
    const error = new Error("No active Vapi voice configuration found");
    timer.fail(error);
    throw error;
  }
  if (!architecture.vapiVoice.enabled) {
    const error = new Error(
      "Vapi voice layer is disabled in the agent architecture."
    );
    timer.fail(error);
    throw error;
  }

  const vapiManagementMode = getWorkspaceVapiManagementMode(workspace.metadata);
  if (!vapiConfig.phoneNumberId) {
    const error = new Error("Vapi phone number is not configured");
    timer.fail(error);
    throw error;
  }
  logger.info("triggerAICall.configurationLoaded", {
    workspaceId,
    leadId,
    enrollmentId: data.enrollmentId || null,
    vapiManagementMode,
    hasAssistantId: Boolean(vapiConfig.assistantId),
    phoneNumberId: vapiConfig.phoneNumberId,
  });

  let assistantId = vapiConfig.assistantId || "";
  if (!assistantId) {
    if (vapiManagementMode === "managed_in_vapi") {
      const error = new Error(
        "Vapi manual mode is enabled, so a saved Assistant ID is required."
      );
      timer.fail(error);
      throw error;
    }

    const provisioned = await provisionWorkspaceVapiAssistant({
      workspaceId,
      workspaceName: workspace.name,
      config: vapiConfig,
      appBaseUrl: getAppBaseUrl(),
      serverSecret: process.env.VAPI_SERVER_SECRET,
    });

    assistantId = provisioned.assistantId;

    await prisma.vapiConfig.update({
      where: { workspaceId },
      data: {
        assistantId,
        assistantLastSyncedAt: new Date(),
        assistantSyncError: null,
      },
    });
    logger.info("triggerAICall.assistantProvisioned", {
      workspaceId,
      leadId,
      assistantId,
    });
  }

  const unifiedCtx = await buildUnifiedContext(workspaceId, leadId, undefined, undefined, {
    includeInteractionMemory: true,
  });
  const latestConversation = await prisma.conversation.findFirst({
    where: { workspaceId, leadId },
    select: { id: true },
    orderBy: { updatedAt: "desc" },
  });
  const assistantOverrides = await buildOutboundAssistantOverrides({
    workspaceId,
    workspaceName: workspace.name,
    lead,
    unifiedContext: unifiedCtx,
  });
  logger.info("triggerAICall.assistantOverridesBuilt", {
    workspaceId,
    leadId,
    hasKnowledgeContext: Boolean(unifiedCtx.knowledgeContext),
    hasCallContext: Boolean(unifiedCtx.callContext),
    hasInteractionMemory: Boolean(unifiedCtx.interactionMemoryContext),
    chatHistoryCount: unifiedCtx.chatHistory.length,
  });

  const call = await createVapiCall({
    apiKey: vapiConfig.apiKey,
    phoneNumberId: vapiConfig.phoneNumberId,
    customerNumber: lead.whatsappPhone,
    customerName: lead.name || lead.whatsappName || undefined,
    assistantId,
    assistantOverrides,
    name: `${workspace.name} follow-up for ${lead.name || lead.whatsappName || lead.whatsappPhone}`,
    metadata: {
      workspaceId,
      leadId,
      conversationId: latestConversation?.id || "",
      enrollmentId: data.enrollmentId || "",
      provider: "VAPI",
    },
  });
  const providerCallId = readVapiProviderCallId(call);
  if (!providerCallId) {
    const error = new Error("Vapi call response did not include a call id.");
    timer.fail(error, {
      assistantId,
      phoneNumberId: vapiConfig.phoneNumberId,
    });
    throw error;
  }
  const callStatus = readVapiCallStatus(call);

  const callLog = await prisma.callLog.create({
    data: {
      leadId,
      providerCallId,
      provider: "VAPI",
      status: "INITIATED",
      metadata: {
        assistantId,
        phoneNumberId: vapiConfig.phoneNumberId,
        vapiStatus: callStatus,
        assistantOverrides,
        sequence: {
          enrollmentId: data.enrollmentId || null,
        },
        context: {
          leadProfile: unifiedCtx.leadProfile,
          callContext: unifiedCtx.callContext,
          interactionMemoryContext: unifiedCtx.interactionMemoryContext,
          knowledgeContext: unifiedCtx.knowledgeContext,
        },
      },
    },
  });

  await recordLeadTimelineEvent({
    workspaceId,
    leadId,
    type: "CALL_INITIATED",
    source: "VAPI",
    summary: "AI follow-up call initiated through Vapi.",
    callLogId: callLog.id,
    occurredAt: callLog.createdAt,
    details: {
      providerCallId,
      enrollmentId: data.enrollmentId || null,
      assistantId,
      phoneNumberId: vapiConfig.phoneNumberId,
      vapiStatus: callStatus,
    },
  });
  await touchLeadAutomationState({
    workspaceId,
    leadId,
    status: "WAITING_FOR_CALL_RESULT",
    patch: {
      lastOutboundAt: new Date(),
      replyRequired: false,
    },
  });

  await refreshLeadMemory({
    workspaceId,
    leadId,
    mode: "light",
  });

  timer.success({
    callId: providerCallId,
    callLogId: callLog.id,
    assistantId,
  });
  const rawCall = call && typeof call === "object" ? call as Record<string, unknown> : {};

  return {
    ...rawCall,
    id: providerCallId,
    leadFlow: {
      provider: "VAPI",
      providerCallId,
      callLogId: callLog.id,
      status: callStatus,
      assistantId,
      phoneNumberId: vapiConfig.phoneNumberId,
      workspaceId,
      leadId,
      conversationId: latestConversation?.id || null,
      enrollmentId: data.enrollmentId || null,
    },
  };
}
