/**
 * AI Calling Service - starts outbound voice calls through the selected
 * workspace provider. Vapi remains supported; Bolna.ai is handled through the
 * same app-owned call log, memory, sequence, and webhook pipeline.
 */

import { buildUnifiedContext } from "@/lib/ai/context";
import {
  buildAICallingPromptToolContract,
  createBolnaCall,
  getAppBaseUrlFromEnv,
  normalizeAICallingProvider,
  type AICallingProvider,
} from "@/lib/ai-calling";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { assignConsultantToLead } from "@/lib/consultants";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import {
  buildOutboundAssistantOverrides,
  createVapiCall,
  provisionWorkspaceVapiAssistant,
} from "@/lib/vapi";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceVapiManagementMode,
} from "@/lib/workspace-profile";

const logger = createLogger({ component: "aiCalls" });

export type TriggerAICallResult = Record<string, unknown> & {
  id: string;
  leadFlow: {
    provider: AICallingProvider;
    providerCallId: string;
    callLogId: string;
    status: string;
    assistantId: string | null;
    phoneNumberId: string | null;
    workspaceId: string;
    leadId: string;
    conversationId: string | null;
    enrollmentId: string | null;
  };
};

export function getAppBaseUrl() {
  return getAppBaseUrlFromEnv();
}

const AI_CALL_BLOCKED_LEAD_STATUSES = new Set([
  "QUALIFIED",
  "BOOKED",
  "CONVERTED",
  "NOT_INTERESTED",
  "LOST",
]);

function getAiCallBlockedReason(input: {
  leadStatus: string;
  conversationAiEnabled: boolean | null;
  automationStatus: string | null;
}) {
  if (AI_CALL_BLOCKED_LEAD_STATUSES.has(input.leadStatus)) {
    return `lead_status_${input.leadStatus.toLowerCase()}`;
  }

  if (input.conversationAiEnabled === false) {
    return "conversation_in_human_mode";
  }

  if (input.automationStatus === "HANDOFF_REQUIRED") {
    return "human_handoff_required";
  }

  return null;
}

export async function triggerAICall(data: {
  workspaceId: string;
  leadId: string;
  enrollmentId?: string;
  force?: boolean;
}): Promise<TriggerAICallResult> {
  const { workspaceId, leadId } = data;
  const timer = logger.startTimer("triggerAICall", {
    workspaceId,
    leadId,
    enrollmentId: data.enrollmentId || null,
  });

  const [workspace, callingConfig, lead] = await Promise.all([
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true, metadata: true },
    }),
    prisma.vapiConfig.findUnique({ where: { workspaceId } }),
    prisma.lead.findFirst({ where: { id: leadId, workspaceId } }),
  ]);

  if (!workspace) {
    const error = new Error("Workspace not found");
    timer.fail(error);
    throw error;
  }
  if (!lead) {
    const error = new Error("Lead not found in workspace");
    timer.fail(error);
    throw error;
  }
  if (!callingConfig?.isActive) {
    const error = new Error("No active AI calling configuration found");
    timer.fail(error);
    throw error;
  }

  const provider = normalizeAICallingProvider(callingConfig.callingProvider);
  const architecture = getWorkspaceAgentArchitecture(workspace.metadata);
  if (!architecture.vapiVoice.enabled) {
    const error = new Error("AI voice calling is disabled in the agent architecture.");
    timer.fail(error);
    throw error;
  }

  const [latestConversation, automationState] = await Promise.all([
    prisma.conversation.findFirst({
      where: { workspaceId, leadId, channel: "WHATSAPP" },
      orderBy: { updatedAt: "desc" },
      select: { id: true, isAiEnabled: true },
    }),
    prisma.leadAutomationState.findFirst({
      where: { workspaceId, leadId },
      select: { status: true, handoffReason: true },
    }),
  ]);

  if (!data.force) {
    const blockedReason = getAiCallBlockedReason({
      leadStatus: lead.status,
      conversationAiEnabled: latestConversation?.isAiEnabled ?? null,
      automationStatus: automationState?.status || null,
    });
    if (blockedReason) {
      const error = new Error(`AI call blocked: ${blockedReason}`);
      timer.fail(error, {
        leadStatus: lead.status,
        conversationAiEnabled: latestConversation?.isAiEnabled ?? null,
        automationStatus: automationState?.status || null,
      });
      throw error;
    }
  }

  await assignConsultantToLead({
    workspaceId,
    leadId,
    reason: "before_ai_callback",
  }).catch((error) => {
    logger.warn("triggerAICall.consultantAssignmentSkipped", {
      workspaceId,
      leadId,
      error,
    });
  });

  const unifiedCtx = await buildUnifiedContext(workspaceId, leadId, undefined, {
    includeInteractionMemory: true,
  });
  const assistantOverrides = await buildOutboundAssistantOverrides({
    workspaceId,
    workspaceName: workspace.name,
    lead,
    unifiedContext: unifiedCtx,
  });

  logger.info("triggerAICall.configurationLoaded", {
    workspaceId,
    leadId,
    provider,
    enrollmentId: data.enrollmentId || null,
    hasKnowledgeContext: Boolean(unifiedCtx.knowledgeContext),
    hasCallContext: Boolean(unifiedCtx.callContext),
    hasInteractionMemory: Boolean(unifiedCtx.interactionMemoryContext),
    chatHistoryCount: unifiedCtx.chatHistory.length,
  });

  if (provider === "BOLNA") {
    return triggerBolnaCall({
      workspace,
      config: callingConfig,
      lead,
      latestConversationId: latestConversation?.id || null,
      assistantOverrides,
      unifiedCtx,
      enrollmentId: data.enrollmentId || null,
      timer,
    });
  }

  return triggerVapiCall({
    workspace,
    config: callingConfig,
    lead,
    latestConversationId: latestConversation?.id || null,
    assistantOverrides,
    unifiedCtx,
    enrollmentId: data.enrollmentId || null,
    timer,
  });
}

async function triggerVapiCall(input: TriggerProviderInput) {
  const { workspace, config, lead, assistantOverrides, unifiedCtx, timer } = input;
  const apiKey = config.apiKey?.trim();
  if (!apiKey) {
    const error = new Error("Vapi API key is not configured for this workspace.");
    timer.fail(error);
    throw error;
  }
  if (!config.phoneNumberId) {
    const error = new Error("Vapi phone number is not configured.");
    timer.fail(error);
    throw error;
  }

  const vapiManagementMode = getWorkspaceVapiManagementMode(workspace.metadata);
  let assistantId = config.assistantId || "";
  if (!assistantId) {
    if (vapiManagementMode === "managed_in_vapi") {
      const error = new Error(
        "Vapi manual mode is enabled, so a saved Assistant ID is required."
      );
      timer.fail(error);
      throw error;
    }

    const provisioned = await provisionWorkspaceVapiAssistant({
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      config: {
        ...config,
        apiKey,
      } as any,
      appBaseUrl: getAppBaseUrl(),
      serverSecret: process.env.VAPI_SERVER_SECRET,
    });

    assistantId = provisioned.assistantId;

    await prisma.vapiConfig.update({
      where: { workspaceId: workspace.id },
      data: {
        assistantId,
        assistantLastSyncedAt: new Date(),
        assistantSyncError: null,
      },
    });
    logger.info("triggerAICall.vapiAssistantProvisioned", {
      workspaceId: workspace.id,
      leadId: lead.id,
      assistantId,
    });
  }

  const call = await createVapiCall({
    apiKey,
    phoneNumberId: config.phoneNumberId,
    customerNumber: lead.whatsappPhone,
    customerName: lead.name || lead.whatsappName || undefined,
    assistantId,
    assistantOverrides,
    name: `${workspace.name} follow-up for ${
      lead.name || lead.whatsappName || lead.whatsappPhone
    }`,
    metadata: {
      workspaceId: workspace.id,
      leadId: lead.id,
      conversationId: input.latestConversationId || "",
      enrollmentId: input.enrollmentId || "",
      provider: "VAPI",
    },
  });
  const providerCallId = readProviderCallId(call);
  if (!providerCallId) {
    const error = new Error("Vapi call response did not include a call id.");
    timer.fail(error, {
      assistantId,
      phoneNumberId: config.phoneNumberId,
    });
    throw error;
  }
  const callStatus = readProviderCallStatus(call);

  return persistStartedCall({
    provider: "VAPI",
    rawCall: call,
    workspaceId: workspace.id,
    leadId: lead.id,
    conversationId: input.latestConversationId,
    enrollmentId: input.enrollmentId,
    providerCallId,
    callStatus,
    assistantId,
    phoneNumberId: config.phoneNumberId,
    sourceSummary: "AI follow-up call initiated through Vapi.",
    metadata: {
      assistantId,
      phoneNumberId: config.phoneNumberId,
      vapiStatus: callStatus,
      assistantOverrides,
      sequence: {
        enrollmentId: input.enrollmentId,
      },
      context: buildCallContextMetadata(unifiedCtx),
    },
    timer,
  });
}

async function triggerBolnaCall(input: TriggerProviderInput) {
  const { workspace, config, lead, assistantOverrides, unifiedCtx, timer } = input;
  const apiKey = config.bolnaApiKey?.trim();
  const agentId = config.bolnaAgentId?.trim();
  const fromPhoneNumber = config.bolnaFromPhoneNumber?.trim();

  if (!apiKey) {
    const error = new Error("Bolna API key is not configured for this workspace.");
    timer.fail(error);
    throw error;
  }
  if (!agentId) {
    const error = new Error("Bolna Agent ID is not configured for this workspace.");
    timer.fail(error);
    throw error;
  }
  if (!fromPhoneNumber) {
    const error = new Error("Bolna outbound phone number is not configured.");
    timer.fail(error);
    throw error;
  }

  const variableValues = asRecord(assistantOverrides.variableValues);
  const call = await createBolnaCall({
    apiKey,
    agentId,
    fromPhoneNumber,
    recipientPhoneNumber: lead.whatsappPhone,
    userData: {
      ...variableValues,
      workspaceId: workspace.id,
      leadId: lead.id,
      conversationId: input.latestConversationId || "",
      enrollmentId: input.enrollmentId || "",
      callProvider: "BOLNA",
      provider: "BOLNA",
      toolContract: buildAICallingPromptToolContract(getAppBaseUrl(), {
        toolNameFormat: "snake",
      }),
    },
    agentData: {
      ...(config.bolnaVoiceId ? { voice_id: config.bolnaVoiceId } : {}),
    },
  });
  const providerCallId = readProviderCallId(call);
  if (!providerCallId) {
    const error = new Error("Bolna call response did not include an execution id.");
    timer.fail(error, {
      agentId,
      fromPhoneNumber,
    });
    throw error;
  }
  const callStatus = readProviderCallStatus(call);

  return persistStartedCall({
    provider: "BOLNA",
    rawCall: call,
    workspaceId: workspace.id,
    leadId: lead.id,
    conversationId: input.latestConversationId,
    enrollmentId: input.enrollmentId,
    providerCallId,
    callStatus,
    assistantId: agentId,
    phoneNumberId: fromPhoneNumber,
    sourceSummary: "AI follow-up call initiated through Bolna.ai.",
    metadata: {
      agentId,
      fromPhoneNumber,
      bolnaStatus: callStatus,
      userData: variableValues,
      sequence: {
        enrollmentId: input.enrollmentId,
      },
      context: buildCallContextMetadata(unifiedCtx),
    },
    timer,
  });
}

async function persistStartedCall(input: PersistStartedCallInput) {
  const callLog = await prisma.callLog.create({
    data: {
      leadId: input.leadId,
      providerCallId: input.providerCallId,
      provider: input.provider,
      status: "INITIATED",
      metadata: input.metadata as any,
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "CALL_INITIATED",
    source: input.provider,
    summary: input.sourceSummary,
    callLogId: callLog.id,
    occurredAt: callLog.createdAt,
    details: {
      providerCallId: input.providerCallId,
      enrollmentId: input.enrollmentId,
      assistantId: input.assistantId,
      phoneNumberId: input.phoneNumberId,
      providerStatus: input.callStatus,
      provider: input.provider,
    },
  });
  await touchLeadAutomationState({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    status: "WAITING_FOR_CALL_RESULT",
    patch: {
      lastOutboundAt: new Date(),
      replyRequired: false,
    },
  });

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "light",
  });

  input.timer.success({
    callId: input.providerCallId,
    callLogId: callLog.id,
    provider: input.provider,
    assistantId: input.assistantId,
  });
  const rawCall =
    input.rawCall && typeof input.rawCall === "object"
      ? (input.rawCall as Record<string, unknown>)
      : {};

  return {
    ...rawCall,
    id: input.providerCallId,
    leadFlow: {
      provider: input.provider,
      providerCallId: input.providerCallId,
      callLogId: callLog.id,
      status: input.callStatus,
      assistantId: input.assistantId,
      phoneNumberId: input.phoneNumberId,
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      enrollmentId: input.enrollmentId,
    },
  };
}

type TriggerProviderInput = {
  workspace: {
    id: string;
    name: string;
    metadata: unknown;
  };
  config: {
    apiKey?: string | null;
    phoneNumberId?: string | null;
    assistantId?: string | null;
    bolnaApiKey?: string | null;
    bolnaAgentId?: string | null;
    bolnaFromPhoneNumber?: string | null;
    bolnaVoiceId?: string | null;
    [key: string]: unknown;
  };
  lead: {
    id: string;
    name?: string | null;
    whatsappName?: string | null;
    company?: string | null;
    whatsappPhone: string;
    score: number;
    tags: string[];
    status: string;
    email?: string | null;
  };
  latestConversationId: string | null;
  assistantOverrides: Record<string, unknown>;
  unifiedCtx: Awaited<ReturnType<typeof buildUnifiedContext>>;
  enrollmentId: string | null;
  timer: ReturnType<typeof logger.startTimer>;
};

type PersistStartedCallInput = {
  provider: AICallingProvider;
  rawCall: unknown;
  workspaceId: string;
  leadId: string;
  conversationId: string | null;
  enrollmentId: string | null;
  providerCallId: string;
  callStatus: string;
  assistantId: string | null;
  phoneNumberId: string | null;
  sourceSummary: string;
  metadata: Record<string, unknown>;
  timer: ReturnType<typeof logger.startTimer>;
};

function readCallStringField(call: unknown, fields: string[]): string | null {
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

function readProviderCallId(call: unknown) {
  return readCallStringField(call, [
    "id",
    "call_id",
    "callId",
    "execution_id",
    "executionId",
  ]);
}

function readProviderCallStatus(call: unknown) {
  return readCallStringField(call, ["status", "call_status", "callStatus"]) || "initiated";
}

function buildCallContextMetadata(unifiedCtx: Awaited<ReturnType<typeof buildUnifiedContext>>) {
  return {
    leadProfile: unifiedCtx.leadProfile,
    callContext: unifiedCtx.callContext,
    interactionMemoryContext: unifiedCtx.interactionMemoryContext,
    knowledgeContext: unifiedCtx.knowledgeContext,
  };
}

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
