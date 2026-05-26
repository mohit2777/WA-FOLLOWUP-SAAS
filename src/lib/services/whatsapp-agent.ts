/**
 * WhatsApp Agent Service — handles inbound message processing and AI agent turns.
 * Extracted from pipeline.ts for module separation.
 *
 * Contains: handleIncomingMessage + all WhatsApp agent helpers including
 * prompt construction, conversation continuity, deterministic fast paths,
 * intent detection, asset handling, qualification, and reply formatting.
 */

import { prisma } from "@/lib/db";
import {
  DEFAULT_QUALIFICATION_SYSTEM_PROMPT,
  qualifyLead,
  type QualificationResult,
} from "@/lib/ai/qualify";
import {
  buildDirectWhatsAppAdvisorPrompt,
  classifyDirectWhatsAppAdvisorPath,
} from "@/lib/ai/whatsapp-direct-advisor";
import type { AgentToolExecutionRecord } from "@/lib/ai/chat-agent-types";
import type { LLMProvider } from "@/lib/ai/llm";
import { buildUnifiedContext } from "@/lib/ai/context";
import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { runToolAgent } from "@/lib/ai/chat-agent";
import {
  buildPropertyNeedFallbackReply,
  hasPropertySearchIntent,
} from "@/lib/ai/whatsapp-property-intent";
import {
  buildWhatsAppChatAgentToolGuidance,
  createWhatsAppChatAgentTools,
} from "@/lib/ai/chat-agent-tools";
import { buildContextualShortReplyQualificationResult } from "@/lib/ai/whatsapp-fast-path";
import { createWhatsAppClient } from "@/lib/whatsapp";
import {
  listWorkspaceAssetCatalog,
  sendBusinessAssetMessage,
} from "@/lib/business-assets";
import {
  getLeadInteractionMemory,
  type LeadInteractionMemory,
} from "@/lib/lead-interaction-memory";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import {
  buildTraceRuntimeContextSnapshot,
  buildTraceToolCatalog,
  decoratePromptLayers,
  recordAgentTurnTraceFailed,
  recordAgentTurnTracePrepared,
  recordAgentTurnTraceSucceeded,
  recordAgentTurnTraceToolProgress,
} from "@/lib/ai/turn-trace";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceBusinessProfile,
} from "@/lib/workspace-profile";
import { createLogger } from "@/lib/logging";
import {
  createLatencyTrace,
  type LatencyTraceSnapshot,
} from "@/lib/latency-trace";
import { redactSensitiveText } from "@/lib/redaction";
import { buildAgentDecision } from "@/lib/ai/agent-decision";
import { attributeFailure } from "@/lib/ai/trace-attribution";
import { composeAgentPrompt } from "@/lib/ai/compose-agent-prompt";
import {
  buildCompactPriyaMemory,
  buildPriyaMemorySessionKeyFromEnv,
  formatPriyaMemoryForPrompt,
  summarizeCompactPriyaMemory,
} from "@/lib/ai/priya-memory";
import { buildRealEstateLeadUpdate } from "@/lib/real-estate/lead-update";
import { buildStructuredQualificationFields } from "@/lib/real-estate/qualification-contract";
import { bookLeadUsingCalendar, formatBookingReply, inferPreferredTimeWindow, extractPreferredDate, extractPreferredTime } from "./booking";
import { syncLeadToCrm } from "./crm-sync";
import {
  enqueueLeadRoutingEvaluationJob,
  evaluateAndApplyLeadRouting,
} from "./lead-routing";
import {
  createPriyaWhatsAppLiveTools,
} from "./priya-whatsapp-tools";

const logger = createLogger({ component: "whatsappAgent" });
const WHATSAPP_TOOL_AGENT_MAX_ROUNDS = 2;
const WHATSAPP_REFERENCE_CONTEXT_MAX_CHARS = 2600;
const WHATSAPP_AGENT_SOFT_DEADLINE_MS = 52_000;
const POST_REPLY_ROUTING_TIMEOUT_MS = 4_000;

type WhatsAppConversationHistoryEntry = {
  role: "user" | "assistant" | "system";
  content: string;
};
type WhatsAppRuntimeArchitecture = ReturnType<typeof getWorkspaceAgentArchitecture>;
type WhatsAppClient = ReturnType<typeof createWhatsAppClient>;
type WhatsAppAgentRun = Awaited<ReturnType<typeof runToolAgent<QualificationResult>>>;
type WhatsAppToolResult = Record<string, any> | null;
type WhatsAppUnifiedContext = Awaited<ReturnType<typeof buildUnifiedContext>>;
type WhatsAppResolvedRuntimeConfig = Awaited<ReturnType<typeof resolveChatConfig>>;
type WhatsAppLatencyTrace = ReturnType<typeof createLatencyTrace>;
type WhatsAppDeterministicTurn = Awaited<
  ReturnType<typeof selectDeterministicWhatsAppTurn>
>;
type WhatsAppBusinessProfile = ReturnType<typeof getWorkspaceBusinessProfile>;
type WhatsAppToolCatalog = ReturnType<typeof createWhatsAppChatAgentTools>;
type WhatsAppAgentExecutionResult = {
  qualification: QualificationResult;
  agentRun: WhatsAppAgentRun;
  usedTechnicalFallback: boolean;
  usedDirectAiFallback: boolean;
  usedDirectAdvisorPath: boolean;
  usedFastPathReply: boolean;
  usedDeterministicMemoryPath: boolean;
  usedDeterministicAssetPath: boolean;
  usedDeterministicToolContextReply: boolean;
  agentExecutionErrorMessage: string | null;
  directFallbackErrorMessage: string | null;
};
type WhatsAppAgentTurnContext = {
  unifiedCtx: WhatsAppUnifiedContext;
  toolAgentConversationHistory: WhatsAppConversationHistoryEntry[];
  deterministicTurn: WhatsAppDeterministicTurn;
};
type WhatsAppPromptRuntimeContext = {
  businessProfile: WhatsAppBusinessProfile;
  tools: WhatsAppToolCatalog;
  runtimeAiConfig: WhatsAppResolvedRuntimeConfig;
  composedPrompt: ReturnType<typeof composeAgentPrompt>;
  systemPrompt: string;
  referenceContext: string;
};

export async function handleIncomingMessage(data: {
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
}) {
  const {
    workspaceId,
    leadId,
    conversationId,
    messageContent,
    contactPhone,
    traceId,
    inboundMessageType,
    aiProcessingMode,
  } = data;
  const timer = logger.startTimer("handleIncomingMessage", {
    workspaceId,
    leadId,
    conversationId,
    contactPhone,
    messageLength: messageContent.length,
  });
  const startedAt = Date.now();
  const latencyTrace = createLatencyTrace();

  let traceStage = "load_workspace_config";
  let deterministicRoutingResult: unknown = null;
  try {
    traceStage = "stale_inbound_check";
    const staleInboundTurn = await latencyTrace.measure(
      "stale_inbound_check",
      () =>
        detectStaleInboundTurn({
          conversationId,
          inboundExternalMessageId: data.inboundExternalMessageId,
        })
    );
    if (staleInboundTurn.skip) {
      if (traceId) {
        await recordAgentTurnTraceSucceeded({
          traceId,
          executedTools: [],
          finalPayload: {
            skipped: true,
            reason: "superseded_by_newer_inbound_message",
            latestInboundExternalMessageId:
              staleInboundTurn.latestInboundExternalMessageId,
            latestInboundPreview: staleInboundTurn.latestInboundPreview,
          },
          finalReplyText: null,
          usedDirectAiFallback: false,
          usedTechnicalFallback: false,
          diagnostics: {
            inboundMessageType: inboundMessageType || null,
            aiProcessingMode: aiProcessingMode || null,
            staleInboundTurn: true,
            latestInboundExternalMessageId:
              staleInboundTurn.latestInboundExternalMessageId,
            latency: latencyTrace.snapshot(),
          },
        }).catch((error) => {
          logger.warn("handleIncomingMessage.staleTurnTraceUpdateFailed", {
            workspaceId,
            leadId,
            conversationId,
            traceId,
            error,
          });
        });
      }

      logger.warn("handleIncomingMessage.staleInboundTurnSkipped", {
        workspaceId,
        leadId,
        conversationId,
        inboundExternalMessageId: data.inboundExternalMessageId || null,
        latestInboundExternalMessageId:
          staleInboundTurn.latestInboundExternalMessageId,
      });
      timer.success({
        skipped: true,
        reason: "superseded_by_newer_inbound_message",
        latency: latencyTrace.snapshot(),
      });
      return {
        skipped: true,
        reason: "superseded_by_newer_inbound_message",
      };
    }

    traceStage = "load_workspace_config";
    const [aiConfig, waConfig, workspace] = await latencyTrace.measure(
      "load_workspace_config",
      () =>
        Promise.all([
          prisma.aIConfig.findUnique({ where: { workspaceId } }),
          prisma.whatsAppConfig.findUnique({ where: { workspaceId } }),
          prisma.workspace.findUnique({
            where: { id: workspaceId },
            select: { name: true, metadata: true },
          }),
        ])
    );

    if (!aiConfig || !waConfig || !workspace) {
      throw new Error("Workspace not configured");
    }

    const architecture = getWorkspaceAgentArchitecture(workspace.metadata);
    logger.info("handleIncomingMessage.contextLoaded", {
      workspaceId,
      leadId,
      conversationId,
      aiProvider: aiConfig.provider,
      aiModel: aiConfig.model,
      whatsappQualificationEnabled: architecture.whatsappQualification.enabled,
    });

    if (!architecture.whatsappQualification.enabled) {
      await latencyTrace.measure("automation_state.disabled", () =>
        touchLeadAutomationState({
          workspaceId,
          leadId,
          status: "HANDOFF_REQUIRED",
          patch: {
            handoffReason: architecture.whatsappQualification.allowHumanHandoff
              ? "CUSTOMER_REQUESTED_HUMAN"
              : null,
            replyRequired: true,
            lastAiDecision: {
              source: "architecture",
              layer: "whatsappQualification",
              action: "disabled",
            },
          },
        })
      );
      if (traceId) {
        await recordAgentTurnTraceSucceeded({
          traceId,
          executedTools: [],
          finalPayload: {
            skipped: true,
            reason: "whatsapp_qualification_disabled",
          },
          finalReplyText: null,
          usedDirectAiFallback: false,
          usedTechnicalFallback: false,
          diagnostics: {
            inboundMessageType: inboundMessageType || null,
            aiProcessingMode: aiProcessingMode || null,
            architectureKnowledgeBaseEnabled:
              architecture.orchestration.useKnowledgeBase,
            latency: latencyTrace.snapshot(),
          },
        }).catch((error) => {
          logger.warn("handleIncomingMessage.skippedTraceUpdateFailed", {
            workspaceId,
            leadId,
            conversationId,
            traceId,
            error,
          });
        });
      }
      timer.success({
        skipped: true,
        reason: "whatsapp_qualification_disabled",
        latency: latencyTrace.snapshot(),
      });
      return { skipped: true };
    }

    traceStage = "build_context";
    const {
      unifiedCtx,
      toolAgentConversationHistory,
      deterministicTurn,
    } = await buildWhatsAppAgentTurnContext({
      workspaceId,
      leadId,
      conversationId,
      messageContent,
      contactName: data.contactName,
      architecture,
      latencyTrace,
    });

    traceStage = "resolve_runtime";
    const promptRuntimeContext = await prepareWhatsAppAgentRuntimeAndPrompt({
      workspaceId,
      leadId,
      conversationId,
      workspaceName: workspace.name,
      workspaceMetadata: workspace.metadata,
      aiConfig,
      architecture,
      unifiedCtx,
      conversationHistory: toolAgentConversationHistory,
      traceId,
      inboundMessageType,
      aiProcessingMode,
      latencyTrace,
    });
    const {
      businessProfile,
      tools,
      runtimeAiConfig,
      composedPrompt,
      systemPrompt,
      referenceContext,
    } = promptRuntimeContext;
    traceStage = "agent_execution";
    const agentExecution = await executeWhatsAppAgentTurn({
      workspaceId,
      leadId,
      conversationId,
      messageContent,
      contactName: data.contactName,
      traceId,
      aiBasePrompt: aiConfig.chatSystemPrompt,
      workspaceName: workspace.name,
      businessProfile,
      runtimeAiConfig,
      deterministicTurn,
      architecture,
      unifiedCtx,
      conversationHistory: toolAgentConversationHistory,
      tools,
      systemPrompt,
      referenceContext,
      fallbackQualificationPrompt: composedPrompt.systemPrompt,
      latencyTrace,
    });
    let {
      qualification,
      agentRun,
      usedTechnicalFallback,
      usedDirectAiFallback,
      usedDirectAdvisorPath,
      usedFastPathReply,
      usedDeterministicMemoryPath,
      usedDeterministicAssetPath,
      usedDeterministicToolContextReply,
      agentExecutionErrorMessage,
      directFallbackErrorMessage,
    } = agentExecution;

    logger.info("handleIncomingMessage.agentCompleted", {
      workspaceId,
      leadId,
      conversationId,
      status: qualification.status,
      score: qualification.score,
      nextAction: qualification.nextAction,
      executedToolNames: agentRun.executedTools.map((tool) => tool.name),
      hasAssetSuggestion: Boolean(qualification.assetId),
    });

    // Build the decision object â€” captures what the system brain decided
    const agentDecision = buildAgentDecision({
      qualification,
      executedTools: agentRun.executedTools,
      interactionMemory: unifiedCtx.interactionMemory,
      messageContent,
    });
    logger.info("handleIncomingMessage.decisionBuilt", {
      workspaceId,
      leadId,
      conversationId,
      detectedIntent: agentDecision.detectedIntent,
      confidence: agentDecision.confidence,
      selectedAction: agentDecision.selectedAction,
      humanReviewNeeded: agentDecision.humanReviewNeeded,
      isReturningLead: agentDecision.memoryUsed.isReturningLead,
    });

    let bookingResult = findToolResult(
      agentRun.executedTools,
      "bookCustomerAppointment"
    );
    const handoffResult = findToolResult(
      agentRun.executedTools,
      "requestHumanHandoff"
    );
    const sequenceResult = findToolResult(
      agentRun.executedTools,
      "enrollDefaultFollowUpSequence"
    );

    if (
      !bookingResult?.success &&
      !handoffResult?.success &&
      shouldAutoBookFromQualification(qualification, architecture)
    ) {
      traceStage = "booking_auto_repair";
      bookingResult = await repairMissingWhatsAppBookingToolResult({
        workspaceId,
        leadId,
        contactName: data.contactName,
        messageContent,
        qualification,
        agentRun,
        traceId,
        latencyTrace,
      });
    }

    traceStage = "lead_update";
    await persistWhatsAppLeadUpdateAfterAgentTurn({
      workspaceId,
      leadId,
      conversationId,
      messageContent,
      qualification,
      bookingResult,
      handoffResult,
      architecture,
      lastCallOutcome: unifiedCtx.temporalContext.lastCallOutcome || null,
      executedTools: agentRun.executedTools,
      latencyTrace,
    });

    qualification = buildLeadFacingWhatsAppQualification({
      qualification,
      bookingResult,
      contactName: data.contactName,
      latestUserMessage: messageContent,
      knowledgeMatches: unifiedCtx.knowledgeMatches,
    });

    traceStage = "whatsapp_reply_send";
    const waClient = await latencyTrace.measure("whatsapp_reply_send", () =>
      sendAndPersistWhatsAppReply({
        workspaceId,
        leadId,
        conversationId,
        contactPhone,
        qualification,
        waConfig,
        architecture,
      })
    );

    if (data.inboundExternalMessageId) {
      void waClient.markAsRead(data.inboundExternalMessageId).catch((error) => {
        logger.warn("handleIncomingMessage.markInboundAsReadFailed", {
          workspaceId,
          leadId,
          conversationId,
          inboundExternalMessageId: data.inboundExternalMessageId,
          error,
        });
      });
    }

    let finalAutomationStatus = mapQualificationToAutomationStatus(qualification);
    try {
      traceStage = "automation_state";
      finalAutomationStatus = await latencyTrace.measure(
        "automation_state.post_reply",
        () =>
          updateWhatsAppPostReplyAutomationState({
            workspaceId,
            leadId,
            conversationId,
            qualification,
            architecture,
            handoffResult,
            bookingResult,
            sequenceResult,
            executedTools: agentRun.executedTools,
          })
      );

      await recordWhatsAppFallbackTimelineNotes({
        workspaceId,
        leadId,
        conversationId,
        runtimeAiConfig,
        usedTechnicalFallback,
        usedDirectAiFallback,
        agentExecutionErrorMessage,
        directFallbackErrorMessage,
      });

      traceStage = "deterministic_routing";
      const routingReferenceTime = new Date();
      const routingBudgetMs = getRemainingPostReplyBudget(
        startedAt,
        POST_REPLY_ROUTING_TIMEOUT_MS
      );
      deterministicRoutingResult =
        routingBudgetMs > 0
          ? await latencyTrace.measure("deterministic_routing", () =>
              runPostReplyTaskWithTimeout({
                label: "deterministic_routing",
                timeoutMs: routingBudgetMs,
                run: () =>
                  evaluateAndApplyLeadRouting({
                    workspaceId,
                    leadId,
                    trigger: "WHATSAPP_INBOUND",
                    referenceTime: routingReferenceTime,
                    reason: "post_whatsapp_agent_turn",
                  }),
                onFailure: (error) => ({
                  action: "routing_failed",
                  error: error instanceof Error ? error.message : String(error),
                }),
                onTimeout: () => ({
                  action: "routing_deferred",
                  reason: "post_reply_budget_exhausted",
                  timeoutMs: routingBudgetMs,
                }),
                logContext: { workspaceId, leadId, conversationId },
              })
            )
          : {
              action: "routing_deferred",
              reason: "post_reply_budget_exhausted",
              timeoutMs: 0,
            };

      deterministicRoutingResult = await enqueueRoutingRecoveryIfDeferred({
        workspaceId,
        leadId,
        conversationId,
        referenceTime: routingReferenceTime,
        routingResult: deterministicRoutingResult,
      });
    } catch (postReplyError) {
      deterministicRoutingResult = {
        action: "post_reply_failed_after_whatsapp_send",
        stage: traceStage,
        error:
          postReplyError instanceof Error
            ? postReplyError.message
            : String(postReplyError),
      };
      logger.error(
        "handleIncomingMessage.postReplyFailedAfterWhatsAppSend",
        postReplyError,
        {
          workspaceId,
          leadId,
          conversationId,
          traceStage,
        }
      );
    }

    schedulePostReplyMaintenance({
      workspaceId,
      leadId,
      conversationId,
      traceId,
      inboundMessageType,
      aiProcessingMode,
      agentRun,
      qualification,
      usedDirectAiFallback,
      usedTechnicalFallback,
      agentExecutionErrorMessage,
      directFallbackErrorMessage,
      usedFastPathReply,
      usedDeterministicMemoryPath,
      usedDeterministicAssetPath,
      usedDeterministicToolContextReply,
      finalAutomationStatus,
      deterministicRoutingResult,
      latency: latencyTrace.snapshot(),
      knowledgeMatchCount: unifiedCtx.knowledgeMatches.length,
      agentDecision,
    });

    const latency = latencyTrace.snapshot();
    logger.info("handleIncomingMessage.latencyTrace", {
      workspaceId,
      leadId,
      conversationId,
      latency,
      usedFastPathReply,
      usedDeterministicMemoryPath,
      usedDeterministicAssetPath,
      usedDeterministicToolContextReply,
      usedDirectAdvisorPath,
      usedDirectAiFallback,
      usedTechnicalFallback,
    });
    timer.success({
      status: qualification.status,
      nextAction: qualification.nextAction,
      executedToolCount: agentRun.executedTools.length,
      usedFastPathReply,
      usedDeterministicMemoryPath,
      usedDeterministicAssetPath,
      usedDeterministicToolContextReply,
      usedDirectAdvisorPath,
      usedDirectAiFallback,
      usedTechnicalFallback,
      latency,
    });
    return { qualification, executedTools: agentRun.executedTools };
  } catch (error) {
    await recordFailedWhatsAppTurnTrace({
      traceId,
      traceStage,
      error,
      inboundMessageType,
      aiProcessingMode,
      latency: latencyTrace.snapshot(),
    });
    timer.fail(error, { stage: traceStage, latency: latencyTrace.snapshot() });
    throw error;
  }
}

async function buildWhatsAppAgentTurnContext(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  messageContent: string;
  contactName?: string;
  architecture: WhatsAppRuntimeArchitecture;
  latencyTrace: WhatsAppLatencyTrace;
}): Promise<WhatsAppAgentTurnContext> {
  const shouldPrefetchKnowledge = shouldPrefetchKnowledgeForInboundMessage(
    input.messageContent
  );
  const shouldUseLightFastPathContext = shouldUseLightContextForFastPath(
    input.messageContent
  );
  const shouldIncludeInteractionMemory =
    input.architecture.orchestration.useLeadMemory &&
    !shouldUseLightFastPathContext;
  let unifiedCtx = await input.latencyTrace.measure(
    "build_context.initial",
    () =>
      buildUnifiedContext(input.workspaceId, input.leadId, input.messageContent, {
        enableKnowledgeSearch: shouldPrefetchKnowledge,
        includeInteractionMemory: shouldIncludeInteractionMemory,
        includeBusinessAssets: false,
      })
  );
  logger.info("handleIncomingMessage.unifiedContextBuilt", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    chatHistoryCount: unifiedCtx.chatHistory.length,
    hasCallContext: Boolean(unifiedCtx.callContext),
    assetCount: unifiedCtx.businessAssets.length,
    hasInteractionMemory: Boolean(unifiedCtx.interactionMemoryContext),
    interactionMemoryIncluded: shouldIncludeInteractionMemory,
    knowledgePrefetchEnabled: shouldPrefetchKnowledge,
    knowledgeMatchCount: unifiedCtx.knowledgeMatches.length,
    lightFastPathContext: shouldUseLightFastPathContext,
  });

  let toolAgentConversationHistory = selectToolAgentConversationHistory(
    unifiedCtx.chatHistory
  );
  let deterministicTurn = await input.latencyTrace.measure(
    "deterministic_turn.initial",
    () =>
      selectDeterministicWhatsAppTurn({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId,
        messageContent: input.messageContent,
        contactName: input.contactName,
        architecture: input.architecture,
        conversationHistory: toolAgentConversationHistory,
      })
  );

  if (
    shouldUseLightFastPathContext &&
    input.architecture.orchestration.useLeadMemory &&
    !deterministicTurn.deterministicMemoryTurn &&
    !deterministicTurn.deterministicAssetTurn &&
    !deterministicTurn.fastPathQualification
  ) {
    unifiedCtx = await input.latencyTrace.measure(
      "build_context.rich_rebuild",
      () =>
        buildUnifiedContext(input.workspaceId, input.leadId, input.messageContent, {
          enableKnowledgeSearch: shouldPrefetchKnowledge,
          includeInteractionMemory: true,
          includeBusinessAssets: false,
        })
    );
    toolAgentConversationHistory = selectToolAgentConversationHistory(
      unifiedCtx.chatHistory
    );
    deterministicTurn = await input.latencyTrace.measure(
      "deterministic_turn.rich_rebuild",
      () =>
        selectDeterministicWhatsAppTurn({
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          messageContent: input.messageContent,
          contactName: input.contactName,
          architecture: input.architecture,
          conversationHistory: toolAgentConversationHistory,
        })
    );
    logger.info("handleIncomingMessage.richContextRebuilt", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      chatHistoryCount: unifiedCtx.chatHistory.length,
      hasInteractionMemory: Boolean(unifiedCtx.interactionMemoryContext),
      knowledgeMatchCount: unifiedCtx.knowledgeMatches.length,
    });
  }

  return {
    unifiedCtx,
    toolAgentConversationHistory,
    deterministicTurn,
  };
}

async function prepareWhatsAppAgentRuntimeAndPrompt(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  workspaceName: string;
  workspaceMetadata: Parameters<typeof getWorkspaceBusinessProfile>[0];
  aiConfig: Parameters<typeof resolveChatConfig>[1] & {
    chatSystemPrompt?: string | null;
  };
  architecture: WhatsAppRuntimeArchitecture;
  unifiedCtx: WhatsAppUnifiedContext;
  conversationHistory: WhatsAppConversationHistoryEntry[];
  traceId?: string;
  inboundMessageType?: string;
  aiProcessingMode?: string;
  latencyTrace: WhatsAppLatencyTrace;
}): Promise<WhatsAppPromptRuntimeContext> {
  const businessProfile = input.latencyTrace.measureSync(
    "business_profile",
    () => getWorkspaceBusinessProfile(input.workspaceMetadata)
  );
  const tools = input.latencyTrace.measureSync("tool_catalog_prepare", () =>
    createWhatsAppChatAgentTools({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      architecture: input.architecture,
      availableBusinessAssets: input.unifiedCtx.businessAssets,
    })
  );
  logger.info("handleIncomingMessage.toolsPrepared", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    toolNames: tools.map((tool) => tool.name),
    businessAssetCount: input.unifiedCtx.businessAssets.length,
  });

  const runtimeAiConfig = await input.latencyTrace.measure(
    "resolve_runtime",
    () => resolveChatConfig(input.workspaceId, input.aiConfig)
  );
  logger.info("handleIncomingMessage.conversationPrepared", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    originalMessageCount: input.unifiedCtx.chatHistory.length,
    selectedMessageCount: input.conversationHistory.length,
    originalCharCount: sumConversationChars(input.unifiedCtx.chatHistory),
    selectedCharCount: sumConversationChars(input.conversationHistory),
  });
  logger.info("handleIncomingMessage.chatRuntimeResolved", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    provider: runtimeAiConfig.provider,
    model: runtimeAiConfig.model,
  });

  const composedPrompt = input.latencyTrace.measureSync("prompt_compose", () =>
    composeAgentPrompt({
      channel: "WHATSAPP_QUALIFICATION",
      basePrompt:
        input.aiConfig.chatSystemPrompt || DEFAULT_QUALIFICATION_SYSTEM_PROMPT,
      workspaceName: input.workspaceName,
      businessProfile,
      architecture: input.architecture,
      interactionMemory: input.unifiedCtx.interactionMemory,
      leadStatus: input.unifiedCtx.leadProfile.status,
      leadName: input.unifiedCtx.leadProfile.name,
      toolGuidance: buildWhatsAppChatAgentToolGuidance(tools),
    })
  );
  const systemPrompt = composedPrompt.systemPrompt;
  const promptLayers = decoratePromptLayers(composedPrompt.promptLayers);
  const referenceContext = buildWhatsAppToolAgentReferenceContext(
    input.unifiedCtx
  );
  const priyaMemorySessionKey = buildPriyaMemorySessionKeyFromEnv({
    workspaceId: input.workspaceId,
    phone: input.unifiedCtx.leadProfile.phone,
  });
  const priyaCompactMemory = buildCompactPriyaMemory(
    input.unifiedCtx,
    priyaMemorySessionKey
  );
  logger.info("handleIncomingMessage.promptBuilt", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    systemPromptLength: systemPrompt.length,
    referenceContextLength: referenceContext.length,
    chatHistoryCount: input.unifiedCtx.chatHistory.length,
    promptLayerCount: promptLayers.length,
  });

  if (input.traceId) {
    await input.latencyTrace.measure("trace_prepared", () =>
      recordAgentTurnTracePrepared({
        traceId: input.traceId!,
        provider: runtimeAiConfig.provider,
        model: runtimeAiConfig.model,
        systemPrompt,
        promptLayers,
        conversationHistory: input.conversationHistory,
        runtimeContext: buildTraceRuntimeContextSnapshot({
          unifiedCtx: input.unifiedCtx,
          conversationHistory: input.conversationHistory,
        }),
        knowledgeMatches: input.unifiedCtx.knowledgeMatches.map((match) => ({
          title: match.title,
          label: match.label,
          similarity: match.similarity,
          guide: match.guide,
          content: compactPromptText(match.content, 900),
        })),
        availableTools: buildTraceToolCatalog(tools),
        diagnostics: {
          inboundMessageType: input.inboundMessageType || null,
          aiProcessingMode: input.aiProcessingMode || null,
          architectureKnowledgeBaseEnabled:
            input.architecture.orchestration.useKnowledgeBase,
          priyaMemory: summarizeCompactPriyaMemory(priyaCompactMemory),
          latency: input.latencyTrace.snapshot(),
        },
      })
    );
  }

  return {
    businessProfile,
    tools,
    runtimeAiConfig,
    composedPrompt,
    systemPrompt,
    referenceContext,
  };
}

async function executeWhatsAppAgentTurn(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  messageContent: string;
  contactName?: string;
  traceId?: string;
  aiBasePrompt?: string | null;
  workspaceName: string;
  businessProfile: WhatsAppBusinessProfile;
  runtimeAiConfig: WhatsAppResolvedRuntimeConfig;
  deterministicTurn: WhatsAppDeterministicTurn;
  architecture: WhatsAppRuntimeArchitecture;
  unifiedCtx: WhatsAppUnifiedContext;
  conversationHistory: WhatsAppConversationHistoryEntry[];
  tools: WhatsAppToolCatalog;
  systemPrompt: string;
  referenceContext: string;
  fallbackQualificationPrompt: string;
  latencyTrace: WhatsAppLatencyTrace;
}): Promise<WhatsAppAgentExecutionResult> {
  let qualification: QualificationResult | null = null;
  let agentRun: WhatsAppAgentRun | null = null;
  let usedTechnicalFallback = false;
  let usedDirectAiFallback = false;
  let usedDirectAdvisorPath = false;
  let usedFastPathReply = false;
  let usedDeterministicMemoryPath = false;
  let usedDeterministicAssetPath = false;
  let usedDeterministicToolContextReply = false;
  let agentExecutionErrorMessage: string | null = null;
  let directFallbackErrorMessage: string | null = null;
  let directAdvisorErrorMessage: string | null = null;

  const {
    deterministicMemoryTurn,
    deterministicAssetTurn,
    fastPathQualification,
  } = input.deterministicTurn;
  if (deterministicMemoryTurn) {
    usedDeterministicMemoryPath = true;
    qualification = deterministicMemoryTurn.qualification;
    agentRun = {
      provider: input.runtimeAiConfig.provider,
      model: input.runtimeAiConfig.model,
      finalText: qualification.suggestedResponse,
      finalPayload: qualification,
      executedTools: deterministicMemoryTurn.executedTools,
    };
    if (input.traceId) {
      await recordAgentTurnTraceToolProgress({
        traceId: input.traceId,
        executedTools: agentRun.executedTools,
      });
    }
    logger.info("handleIncomingMessage.deterministicMemoryPathUsed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      lastActionKind:
        deterministicMemoryTurn.memory.lastAssistantAction?.kind || null,
      executedToolNames: agentRun.executedTools.map((tool) => tool.name),
    });
  } else if (deterministicAssetTurn) {
    usedDeterministicAssetPath = true;
    qualification = deterministicAssetTurn.qualification;
    agentRun = {
      provider: input.runtimeAiConfig.provider,
      model: input.runtimeAiConfig.model,
      finalText: qualification.suggestedResponse,
      finalPayload: qualification,
      executedTools: deterministicAssetTurn.executedTools,
    };
    if (input.traceId) {
      await recordAgentTurnTraceToolProgress({
        traceId: input.traceId,
        executedTools: agentRun.executedTools,
      });
    }
    logger.info("handleIncomingMessage.deterministicAssetPathUsed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      assetId: qualification.assetId || null,
      executedToolNames: agentRun.executedTools.map((tool) => tool.name),
    });
  } else if (fastPathQualification) {
    usedFastPathReply = true;
    qualification = fastPathQualification;
    agentRun = {
      provider: input.runtimeAiConfig.provider,
      model: input.runtimeAiConfig.model,
      finalText: qualification.suggestedResponse,
      finalPayload: qualification,
      executedTools: [],
    };
    logger.info("handleIncomingMessage.fastPathReplyUsed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      provider: input.runtimeAiConfig.provider,
      model: input.runtimeAiConfig.model,
      messageLength: input.messageContent.length,
    });
  } else {
    const directAdvisorPath = classifyDirectWhatsAppAdvisorPath({
      messageContent: input.messageContent,
      conversationHistory: input.conversationHistory,
    });

    if (directAdvisorPath.useDirectAdvisor) {
      try {
        qualification = await input.latencyTrace.measure(
          "agent_execution.direct_advisor",
          () =>
            runDirectWhatsAppAdvisorQualification({
              workspaceId: input.workspaceId,
              leadId: input.leadId,
              conversationId: input.conversationId,
              messageContent: input.messageContent,
              runtimeAiConfig: input.runtimeAiConfig,
              basePrompt:
                input.aiBasePrompt || DEFAULT_QUALIFICATION_SYSTEM_PROMPT,
              workspaceName: input.workspaceName,
              businessProfile: input.businessProfile,
              architecture: input.architecture,
              unifiedCtx: input.unifiedCtx,
              conversationHistory: input.conversationHistory,
            })
        );
        usedDirectAdvisorPath = true;
        agentRun = {
          provider: input.runtimeAiConfig.provider,
          model: input.runtimeAiConfig.model,
          finalText: qualification.suggestedResponse,
          finalPayload: qualification,
          executedTools: qualification.priyaLiveExecutedTools || [],
        };
        logger.info("handleIncomingMessage.directAdvisorPathUsed", {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          provider: input.runtimeAiConfig.provider,
          model: input.runtimeAiConfig.model,
          reason: directAdvisorPath.reason,
          knowledgeMatchCount: input.unifiedCtx.knowledgeMatches.length,
          conversationMessageCount: input.conversationHistory.length,
        });
      } catch (error) {
        directAdvisorErrorMessage =
          error instanceof Error ? error.message : String(error);
        logger.warn("handleIncomingMessage.directAdvisorPathFailed", {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          provider: input.runtimeAiConfig.provider,
          model: input.runtimeAiConfig.model,
          reason: directAdvisorPath.reason,
          error,
        });
      }
    } else {
      logger.info("handleIncomingMessage.directAdvisorPathSkipped", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId,
        reason: directAdvisorPath.reason,
      });
    }

    if (
      !agentRun &&
      directAdvisorPath.useDirectAdvisor &&
      isTransientAiRuntimeFailure(directAdvisorErrorMessage)
    ) {
      usedTechnicalFallback = true;
      qualification = buildFailureFallbackQualificationResult(
        input.contactName,
        input.messageContent
      );
      agentRun = {
        provider: input.runtimeAiConfig.provider,
        model: input.runtimeAiConfig.model,
        finalText: qualification.suggestedResponse,
        finalPayload: qualification,
        executedTools: [],
      };
      logger.warn("handleIncomingMessage.directAdvisorTransientFallbackUsed", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId,
        provider: input.runtimeAiConfig.provider,
        model: input.runtimeAiConfig.model,
        directAdvisorErrorMessage,
      });
    }

    if (!agentRun) {
      try {
        agentRun = await input.latencyTrace.measure(
          "agent_execution.tool_agent",
          () =>
            runToolAgent<QualificationResult>({
              provider: input.runtimeAiConfig.provider,
              apiKey: input.runtimeAiConfig.apiKey,
              model: input.runtimeAiConfig.model,
              systemPrompt: input.systemPrompt,
              referenceContext: input.referenceContext,
              conversationHistory: input.conversationHistory,
              tools: input.tools,
              maxToolRounds: WHATSAPP_TOOL_AGENT_MAX_ROUNDS,
              maxOutputTokens: 650,
              temperature: 0.2,
              toolChoice: "required",
              parallelToolCalls: true,
              fallbackFinalizer: (plainText) =>
                buildFallbackQualificationResult(plainText),
              onToolExecuted: input.traceId
                ? async (_record, executedTools) => {
                    await input.latencyTrace.measure(
                      "trace_tool_progress",
                      () =>
                        recordAgentTurnTraceToolProgress({
                          traceId: input.traceId!,
                          executedTools,
                        })
                    );
                  }
                : undefined,
            })
        );
        qualification = agentRun.finalPayload;
      } catch (error) {
        agentExecutionErrorMessage =
          error instanceof Error ? error.message : String(error);
        logger.error("handleIncomingMessage.agentExecutionFailed", error, {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          provider: input.runtimeAiConfig.provider,
          model: input.runtimeAiConfig.model,
          toolNames: input.tools.map((tool) => tool.name),
        });

        const deterministicToolContextTurn = buildDeterministicToolContextTurn({
          messageContent: input.messageContent,
          contactName: input.contactName,
          knowledgeMatches: input.unifiedCtx.knowledgeMatches,
        });

        if (
          deterministicToolContextTurn &&
          isTransientAiRuntimeFailure(agentExecutionErrorMessage)
        ) {
          qualification = deterministicToolContextTurn.qualification;
          usedDeterministicToolContextReply = true;
          agentRun = {
            provider: input.runtimeAiConfig.provider,
            model: input.runtimeAiConfig.model,
            finalText: qualification.suggestedResponse,
            finalPayload: qualification,
            executedTools: deterministicToolContextTurn.executedTools,
          };
          if (input.traceId) {
            await recordAgentTurnTraceToolProgress({
              traceId: input.traceId,
              executedTools: agentRun.executedTools,
            });
          }
          logger.warn("handleIncomingMessage.deterministicToolContextReplyUsed", {
            workspaceId: input.workspaceId,
            leadId: input.leadId,
            conversationId: input.conversationId,
            provider: input.runtimeAiConfig.provider,
            model: input.runtimeAiConfig.model,
            agentExecutionErrorMessage,
            executedToolNames: agentRun.executedTools.map((tool) => tool.name),
            knowledgeMatchCount: input.unifiedCtx.knowledgeMatches.length,
          });
        } else {
          const directAiFallback = await input.latencyTrace.measure(
            "agent_execution.direct_fallback",
            () =>
              attemptDirectQualificationFallback({
                workspaceId: input.workspaceId,
                leadId: input.leadId,
                messageContent: input.messageContent,
                runtimeAiConfig: input.runtimeAiConfig,
                qualificationPrompt: input.fallbackQualificationPrompt,
                contactName: input.contactName,
              })
          );
          if (directAiFallback.qualification) {
            qualification = directAiFallback.qualification;
            usedDirectAiFallback = true;
            logger.warn("handleIncomingMessage.directAiFallbackUsed", {
              workspaceId: input.workspaceId,
              leadId: input.leadId,
              conversationId: input.conversationId,
              provider: input.runtimeAiConfig.provider,
              model: input.runtimeAiConfig.model,
            });
          } else {
            directFallbackErrorMessage = directAiFallback.errorMessage;
            const transientAiFailure =
              isTransientAiRuntimeFailure(agentExecutionErrorMessage) ||
              isTransientAiRuntimeFailure(directFallbackErrorMessage);
            usedTechnicalFallback = true;
            qualification = buildFailureFallbackQualificationResult(
              input.contactName,
              input.messageContent
            );
            logger.warn("handleIncomingMessage.agentFallbackReplyPrepared", {
              workspaceId: input.workspaceId,
              leadId: input.leadId,
              conversationId: input.conversationId,
              provider: input.runtimeAiConfig.provider,
              model: input.runtimeAiConfig.model,
              transientAiFailure,
              directAdvisorErrorMessage,
              agentExecutionErrorMessage,
              directFallbackErrorMessage,
            });
          }
          agentRun = {
            provider: input.runtimeAiConfig.provider,
            model: input.runtimeAiConfig.model,
            finalText: qualification.suggestedResponse,
            finalPayload: qualification,
            executedTools: [],
          };
        }
      }
    }
  }

  if (!agentRun || !qualification) {
    throw new Error("WhatsApp agent did not produce a reply.");
  }

  return {
    qualification,
    agentRun,
    usedTechnicalFallback,
    usedDirectAiFallback,
    usedDirectAdvisorPath,
    usedFastPathReply,
    usedDeterministicMemoryPath,
    usedDeterministicAssetPath,
    usedDeterministicToolContextReply,
    agentExecutionErrorMessage,
    directFallbackErrorMessage,
  };
}

async function repairMissingWhatsAppBookingToolResult(input: {
  workspaceId: string;
  leadId: string;
  contactName?: string;
  messageContent: string;
  qualification: QualificationResult;
  agentRun: WhatsAppAgentRun;
  traceId?: string;
  latencyTrace: WhatsAppLatencyTrace;
}): Promise<WhatsAppToolResult> {
  const autoBookingRecord = await input.latencyTrace.measure(
    "booking_auto_repair",
    () =>
      createAutomaticBookingToolRecord({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        contactName: input.contactName,
        latestUserMessage: input.messageContent,
        qualification: input.qualification,
      })
  );

  input.agentRun.executedTools.push(autoBookingRecord);
  if (input.traceId) {
    await recordAgentTurnTraceToolProgress({
      traceId: input.traceId,
      executedTools: input.agentRun.executedTools,
    });
  }

  return findToolResult(input.agentRun.executedTools, "bookCustomerAppointment");
}

async function persistWhatsAppLeadUpdateAfterAgentTurn(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  messageContent: string;
  qualification: QualificationResult;
  bookingResult: WhatsAppToolResult;
  handoffResult: WhatsAppToolResult;
  architecture: WhatsAppRuntimeArchitecture;
  lastCallOutcome: string | null;
  executedTools: AgentToolExecutionRecord[];
  latencyTrace: WhatsAppLatencyTrace;
}) {
  const existingLeadForUpdate = await input.latencyTrace.measure(
    "lead_update.load_existing",
    () =>
      prisma.lead.findFirst({
        where: { id: input.leadId, workspaceId: input.workspaceId },
        select: { metadata: true },
      })
  );
  const realEstateLeadUpdate = buildRealEstateLeadUpdate({
    existingMetadata: existingLeadForUpdate?.metadata,
    qualification: input.qualification,
    latestMessage: input.messageContent,
    nowIso: new Date().toISOString(),
    hasFutureBooking: Boolean(input.bookingResult?.success),
    lastCallOutcome: input.lastCallOutcome,
    automationStatus: input.handoffResult?.success ? "HANDOFF_REQUIRED" : null,
  });
  const updateData: Record<string, any> = {
    score: realEstateLeadUpdate.score,
    metadata: realEstateLeadUpdate.metadata,
  };

  if (input.qualification.extractedInfo.name) {
    updateData.name = input.qualification.extractedInfo.name;
  }
  if (input.qualification.extractedInfo.email) {
    updateData.email = input.qualification.extractedInfo.email;
  }
  if (input.qualification.extractedInfo.company) {
    updateData.company = input.qualification.extractedInfo.company;
  }

  if (input.bookingResult?.success) {
    updateData.status = "BOOKED";
  } else {
    switch (input.qualification.status) {
      case "QUALIFIED":
        updateData.status = "QUALIFIED";
        break;
      case "INTERESTED":
        updateData.status = "INTERESTED";
        break;
      case "NOT_INTERESTED":
        updateData.status = "NOT_INTERESTED";
        break;
      default:
        updateData.status = "QUALIFYING";
    }
  }

  await input.latencyTrace.measure("lead_update.persist", () =>
    prisma.lead.update({ where: { id: input.leadId }, data: updateData })
  );
  logger.info("handleIncomingMessage.leadUpdated", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    updatedStatus: updateData.status || null,
    updatedFields: Object.keys(updateData),
    realEstateApplied: realEstateLeadUpdate.realEstateApplied,
    realEstateScoreBand: realEstateLeadUpdate.realEstateScoreBand,
    realEstateNextAction:
      realEstateLeadUpdate.realEstateNextAction?.action || null,
    executedToolNames: input.executedTools.map((tool) => tool.name),
  });

  if (updateData.status) {
    const qualificationForTimeline = input.qualification;
    await input.latencyTrace.measure("lead_update.timeline", () =>
      recordLeadTimelineEvent({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        type: "LEAD_STATUS_UPDATED",
        source: "WHATSAPP_AI",
        summary: `Lead status updated to ${String(updateData.status).toLowerCase()} after inbound WhatsApp processing.`,
        conversationId: input.conversationId,
        details: {
          score: realEstateLeadUpdate.score,
          nextAction: qualificationForTimeline.nextAction,
          extractedInfo: qualificationForTimeline.extractedInfo,
          realEstate: realEstateLeadUpdate.realEstateApplied
            ? {
                profile: realEstateLeadUpdate.realEstateProfile,
                band: realEstateLeadUpdate.realEstateScoreBand,
                reasons: realEstateLeadUpdate.realEstateScoreReasons,
                nextAction: realEstateLeadUpdate.realEstateNextAction,
              }
            : null,
          executedToolNames: input.executedTools.map((tool) => tool.name),
        },
      })
    );
  }

  if (
    input.qualification.status === "QUALIFIED" &&
    input.architecture.whatsappQualification.allowCrmSyncOnQualified
  ) {
    logger.info("handleIncomingMessage.crmSyncQueued", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      trigger: "qualified",
    });
    syncLeadToCrm({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      trigger: "qualified",
    }).catch((e) =>
      logger.error("handleIncomingMessage.crmSyncFailed", e, {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        trigger: "qualified",
      })
    );
  }
}

function buildLeadFacingWhatsAppQualification(input: {
  qualification: QualificationResult;
  bookingResult: WhatsAppToolResult;
  contactName?: string;
  latestUserMessage: string;
  knowledgeMatches: WhatsAppUnifiedContext["knowledgeMatches"];
}): QualificationResult {
  const leadFacingReply = buildLeadFacingReply({
    qualification: input.qualification,
    bookingResult: input.bookingResult,
    contactName: input.contactName,
    latestUserMessage: input.latestUserMessage,
    knowledgeMatches: input.knowledgeMatches,
  });
  const structuredFields = buildStructuredQualificationFields({
    source: input.qualification as unknown as Record<string, unknown>,
    message: leadFacingReply,
    status: input.qualification.status,
    nextAction: input.qualification.nextAction,
    reasoning: input.qualification.reasoning,
    extractedInfo: input.qualification.extractedInfo,
    realEstateProfilePatch: input.qualification.realEstateProfilePatch,
  });

  return {
    ...input.qualification,
    ...structuredFields,
    message: leadFacingReply,
    suggestedResponse: leadFacingReply,
    assetId: isInternalJsonPayload(leadFacingReply)
      ? null
      : input.qualification.assetId,
  };
}

async function recordWhatsAppFallbackTimelineNotes(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  runtimeAiConfig: WhatsAppResolvedRuntimeConfig;
  usedTechnicalFallback: boolean;
  usedDirectAiFallback: boolean;
  agentExecutionErrorMessage: string | null;
  directFallbackErrorMessage: string | null;
}) {
  if (input.usedTechnicalFallback) {
    await recordLeadTimelineEvent({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      type: "NOTE_ADDED",
      source: "WHATSAPP_AI",
      summary:
        "WhatsApp AI used a technical fallback reply because the agent or a required tool failed.",
      conversationId: input.conversationId,
      details: {
        provider: input.runtimeAiConfig.provider,
        model: input.runtimeAiConfig.model,
        agentExecutionErrorMessage: input.agentExecutionErrorMessage,
        directFallbackErrorMessage: input.directFallbackErrorMessage,
      },
    }).catch((error) => {
      logger.warn("handleIncomingMessage.technicalFallbackTimelineFailed", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId,
        error,
      });
    });
  }

  if (input.usedDirectAiFallback) {
    await recordLeadTimelineEvent({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      type: "NOTE_ADDED",
      source: "WHATSAPP_AI",
      summary:
        "WhatsApp AI used a direct non-tool fallback because the tool-calling path failed.",
      conversationId: input.conversationId,
      details: {
        provider: input.runtimeAiConfig.provider,
        model: input.runtimeAiConfig.model,
      },
    }).catch((error) => {
      logger.warn("handleIncomingMessage.directFallbackTimelineFailed", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId,
        error,
      });
    });
  }
}

function getRemainingPostReplyBudget(startedAt: number, maxMs: number) {
  const remainingMs = WHATSAPP_AGENT_SOFT_DEADLINE_MS - (Date.now() - startedAt);
  return Math.max(0, Math.min(maxMs, remainingMs));
}

async function runPostReplyTaskWithTimeout<T>(input: {
  label: string;
  timeoutMs: number;
  run: () => Promise<T>;
  onFailure: (error: unknown) => T;
  onTimeout: () => T;
  logContext: Record<string, unknown>;
}): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  const work = input.run();
  const timeoutPromise = new Promise<T>((resolve) => {
    timeout = setTimeout(() => {
      logger.warn("handleIncomingMessage.postReplyTaskTimedOut", {
        task: input.label,
        timeoutMs: input.timeoutMs,
        ...input.logContext,
      });
      resolve(input.onTimeout());
    }, input.timeoutMs);
  });

  try {
    return await Promise.race([work, timeoutPromise]);
  } catch (error) {
    logger.error("handleIncomingMessage.postReplyTaskFailed", error, {
      task: input.label,
      ...input.logContext,
    });
    return input.onFailure(error);
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}

async function enqueueRoutingRecoveryIfDeferred(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  referenceTime: Date;
  routingResult: unknown;
}) {
  if (!isPostReplyRoutingDeferred(input.routingResult)) {
    return input.routingResult;
  }

  let job: Awaited<ReturnType<typeof enqueueLeadRoutingEvaluationJob>> | null = null;
  try {
    job = await enqueueLeadRoutingEvaluationJob({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      trigger: "WHATSAPP_INBOUND",
      referenceTime: input.referenceTime,
      reason: "post_reply_routing_timeout_recovery",
    });
  } catch (error) {
    logger.error("handleIncomingMessage.routingRecoveryQueueFailed", error, {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      referenceTime: input.referenceTime.toISOString(),
    });

    return {
      ...input.routingResult,
      recoveryQueued: false,
      recoveryQueueError: error instanceof Error ? error.message : String(error),
    };
  }

  logger.warn("handleIncomingMessage.routingRecoveryQueued", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    jobId: job?.id || null,
    referenceTime: input.referenceTime.toISOString(),
  });

  return {
    ...input.routingResult,
    recoveryQueued: true,
    recoveryJobId: job?.id || null,
  };
}

function isPostReplyRoutingDeferred(value: unknown): value is Record<string, unknown> {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    (value as Record<string, unknown>).action === "routing_deferred"
  );
}

function schedulePostReplyMaintenance(input: {
  traceId?: string;
  workspaceId: string;
  leadId: string;
  conversationId: string;
  inboundMessageType?: string;
  aiProcessingMode?: string;
  agentRun: WhatsAppAgentRun;
  qualification: QualificationResult;
  usedDirectAiFallback: boolean;
  usedTechnicalFallback: boolean;
  agentExecutionErrorMessage: string | null;
  directFallbackErrorMessage: string | null;
  usedFastPathReply: boolean;
  usedDeterministicMemoryPath: boolean;
  usedDeterministicAssetPath: boolean;
  usedDeterministicToolContextReply: boolean;
  finalAutomationStatus: string;
  deterministicRoutingResult: unknown;
  latency: LatencyTraceSnapshot;
  knowledgeMatchCount: number;
  agentDecision: unknown;
}) {
  void refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "light",
  }).catch((error) => {
    logger.warn("handleIncomingMessage.memoryRefreshFailedAfterReply", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      error,
    });
  });

  void recordSuccessfulWhatsAppTurnTrace(input).catch((error) => {
    logger.warn("handleIncomingMessage.successTraceDeferredUpdateFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      traceId: input.traceId || null,
      error,
    });
  });
}

async function sendAndPersistWhatsAppReply(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  contactPhone: string;
  qualification: QualificationResult;
  waConfig: { accessToken: string; phoneNumberId: string };
  architecture: WhatsAppRuntimeArchitecture;
}): Promise<WhatsAppClient> {
  const waClient = createWhatsAppClient(
    input.waConfig.accessToken,
    input.waConfig.phoneNumberId
  );

  try {
    logger.info("handleIncomingMessage.replyAttempting", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      usingAssetReply:
        Boolean(input.qualification.assetId) &&
        input.architecture.whatsappQualification.allowAssetSelection,
      responseLength: input.qualification.suggestedResponse.length,
      assetId: input.qualification.assetId || null,
    });

    if (
      input.qualification.assetId &&
      input.architecture.whatsappQualification.allowAssetSelection
    ) {
      const assetCaption = readQualificationAssetCaption(input.qualification);
      await sendBusinessAssetMessage({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId,
        assetId: input.qualification.assetId,
        to: input.contactPhone,
        client: waClient,
        caption: assetCaption,
        sendMode: "chatbot_asset",
      });
      logger.info("handleIncomingMessage.assetReplySent", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId,
        assetId: input.qualification.assetId,
        hasAssetCaption: Boolean(assetCaption),
        toolAgent: true,
      });

      const confirmationMsgId = await waClient.sendTextMessage(
        input.contactPhone,
        input.qualification.suggestedResponse
      );
      try {
        await prisma.message.create({
          data: {
            conversationId: input.conversationId,
            role: "ASSISTANT",
            content: input.qualification.suggestedResponse,
            whatsappMsgId: confirmationMsgId,
            metadata: {
              source: "chatbot_asset_confirmation",
              assetId: input.qualification.assetId,
            },
          },
        });
        await createOutboundMessageRecord({
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          externalMessageId: confirmationMsgId,
          sendMode: "chatbot_asset_confirmation",
          content: input.qualification.suggestedResponse,
          variableData: {
            assetId: input.qualification.assetId,
            pairedMedia: true,
          },
        });
      } catch (persistenceError) {
        logger.error(
          "handleIncomingMessage.assetConfirmationPersistenceFailedAfterSend",
          persistenceError,
          {
            workspaceId: input.workspaceId,
            leadId: input.leadId,
            conversationId: input.conversationId,
            outboundMessageId: confirmationMsgId,
            assetId: input.qualification.assetId,
          }
        );
      }
      logger.info("handleIncomingMessage.assetConfirmationTextSent", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId,
        outboundMessageId: confirmationMsgId,
        assetId: input.qualification.assetId,
        responseLength: input.qualification.suggestedResponse.length,
        toolAgent: true,
      });

      return waClient;
    }

    const msgId = await waClient.sendTextMessage(
      input.contactPhone,
      input.qualification.suggestedResponse
    );
    try {
      await prisma.message.create({
        data: {
          conversationId: input.conversationId,
          role: "ASSISTANT",
          content: input.qualification.suggestedResponse,
          whatsappMsgId: msgId,
        },
      });
      await createOutboundMessageRecord({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId,
        externalMessageId: msgId,
        sendMode: "chatbot_free_text",
        content: input.qualification.suggestedResponse,
      });
    } catch (persistenceError) {
      logger.error(
        "handleIncomingMessage.textReplyPersistenceFailedAfterSend",
        persistenceError,
        {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          outboundMessageId: msgId,
        }
      );
    }
    logger.info("handleIncomingMessage.textReplySent", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      outboundMessageId: msgId,
      responseLength: input.qualification.suggestedResponse.length,
      toolAgent: true,
    });

    return waClient;
  } catch (error) {
    logger.error("handleIncomingMessage.replySendFailed", error, {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      assetId: input.qualification.assetId || null,
      phoneNumberId: input.waConfig.phoneNumberId,
    });
    throw new Error(
      `WhatsApp reply send failed: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

async function updateWhatsAppPostReplyAutomationState(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  qualification: QualificationResult;
  architecture: WhatsAppRuntimeArchitecture;
  handoffResult: WhatsAppToolResult;
  bookingResult: WhatsAppToolResult;
  sequenceResult: WhatsAppToolResult;
  executedTools: AgentToolExecutionRecord[];
}): Promise<string> {
  if (input.handoffResult?.success) {
    const finalAutomationStatus = "HANDOFF_REQUIRED";
    await touchLeadAutomationState({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status: finalAutomationStatus,
      patch: {
        lastOutboundAt: new Date(),
        handoffReason: input.handoffResult.handoffReason || "LOW_CONFIDENCE",
        lastAiDecision: input.qualification,
      },
    });
    logger.info("handleIncomingMessage.automationStateUpdated", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      automationStatus: finalAutomationStatus,
      reason: "handoff_tool",
    });
    return finalAutomationStatus;
  }

  if (input.bookingResult?.success) {
    const finalAutomationStatus = "COMPLETED";
    await touchLeadAutomationState({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status: finalAutomationStatus,
      patch: {
        lastOutboundAt: new Date(),
        lastAiDecision: input.qualification,
      },
    });
    logger.info("handleIncomingMessage.automationStateUpdated", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      automationStatus: finalAutomationStatus,
      reason: "booking_tool",
    });
    return finalAutomationStatus;
  }

  if (input.sequenceResult?.success) {
    const finalAutomationStatus = "ACTIVE";
    await touchLeadAutomationState({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status: finalAutomationStatus,
      patch: {
        lastOutboundAt: new Date(),
        activeSequenceId: input.sequenceResult.sequenceId || null,
        activeEnrollmentId: input.sequenceResult.enrollmentId || null,
        lastAiDecision: input.qualification,
      },
    });
    logger.info("handleIncomingMessage.automationStateUpdated", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      automationStatus: finalAutomationStatus,
      reason: "sequence_tool",
      sequenceId: input.sequenceResult.sequenceId || null,
      enrollmentId: input.sequenceResult.enrollmentId || null,
    });
    return finalAutomationStatus;
  }

  if (input.qualification.nextAction === "BOOK_CALL") {
    const finalAutomationStatus = input.architecture.whatsappQualification
      .allowHumanHandoff
      ? "HANDOFF_REQUIRED"
      : "ACTIVE";
    await touchLeadAutomationState({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status: finalAutomationStatus,
      patch: {
        lastOutboundAt: new Date(),
        handoffReason: input.architecture.whatsappQualification.allowHumanHandoff
          ? "HIGH_VALUE_LEAD"
          : null,
        lastAiDecision: input.qualification,
      },
    });
    logger.info("handleIncomingMessage.automationStateUpdated", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      automationStatus: finalAutomationStatus,
      reason: "booking_requested_without_tool",
    });
    logger.warn("handleIncomingMessage.bookingRequestedWithoutBookingTool", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      toolNames: input.executedTools.map((tool) => tool.name),
    });
    return finalAutomationStatus;
  }

  const finalAutomationStatus = mapQualificationToAutomationStatus(
    input.qualification
  );
  await touchLeadAutomationState({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    status: finalAutomationStatus,
    patch: {
      lastOutboundAt: new Date(),
      lastAiDecision: input.qualification,
    },
  });
  logger.info("handleIncomingMessage.automationStateUpdated", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    automationStatus: finalAutomationStatus,
    reason: "qualification_mapping",
  });
  return finalAutomationStatus;
}

async function recordSuccessfulWhatsAppTurnTrace(input: {
  traceId?: string;
  workspaceId: string;
  leadId: string;
  conversationId: string;
  inboundMessageType?: string;
  aiProcessingMode?: string;
  agentRun: WhatsAppAgentRun;
  qualification: QualificationResult;
  usedDirectAiFallback: boolean;
  usedTechnicalFallback: boolean;
  agentExecutionErrorMessage: string | null;
  directFallbackErrorMessage: string | null;
  usedFastPathReply: boolean;
  usedDeterministicMemoryPath: boolean;
  usedDeterministicAssetPath: boolean;
  usedDeterministicToolContextReply: boolean;
  finalAutomationStatus: string;
  deterministicRoutingResult: unknown;
  latency: LatencyTraceSnapshot;
  knowledgeMatchCount: number;
  agentDecision: unknown;
}) {
  if (!input.traceId) {
    return;
  }

  await recordAgentTurnTraceSucceeded({
    traceId: input.traceId,
    executedTools: input.agentRun.executedTools,
    finalPayload: input.qualification as unknown as Record<string, unknown>,
    finalReplyText: input.qualification.suggestedResponse,
    usedDirectAiFallback: input.usedDirectAiFallback,
    usedTechnicalFallback: input.usedTechnicalFallback,
    diagnostics: {
      inboundMessageType: input.inboundMessageType || null,
      aiProcessingMode: input.aiProcessingMode || null,
      agentExecutionErrorMessage: input.agentExecutionErrorMessage,
      directFallbackErrorMessage: input.directFallbackErrorMessage,
      usedFastPathReply: input.usedFastPathReply,
      usedDeterministicMemoryPath: input.usedDeterministicMemoryPath,
      usedDeterministicAssetPath: input.usedDeterministicAssetPath,
      usedDeterministicToolContextReply: input.usedDeterministicToolContextReply,
      finalAutomationStatus: input.finalAutomationStatus,
      deterministicRoutingResult: input.deterministicRoutingResult,
      latency: input.latency,
      executedToolNames: input.agentRun.executedTools.map((tool) => tool.name),
      knowledgeMatchCount: input.knowledgeMatchCount,
      decision: input.agentDecision,
    },
  }).catch((error) => {
    logger.warn("handleIncomingMessage.successTraceUpdateFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      traceId: input.traceId,
      error,
    });
  });
}

async function recordFailedWhatsAppTurnTrace(input: {
  traceId?: string;
  traceStage: string;
  error: unknown;
  inboundMessageType?: string;
  aiProcessingMode?: string;
  latency?: LatencyTraceSnapshot;
}) {
  if (!input.traceId) {
    return;
  }

  await recordAgentTurnTraceFailed({
    traceId: input.traceId,
    errorStage: input.traceStage,
    error: input.error,
    diagnostics: {
      inboundMessageType: input.inboundMessageType || null,
      aiProcessingMode: input.aiProcessingMode || null,
      failureAttribution: attributeFailure(
        input.traceStage,
        input.error instanceof Error ? input.error.message : String(input.error)
      ),
      latency: input.latency || null,
    },
  }).catch(() => {});
}

async function runDirectWhatsAppAdvisorQualification(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  messageContent: string;
  runtimeAiConfig: {
    provider: LLMProvider;
    apiKey: string;
    model: string;
  };
  basePrompt: string;
  workspaceName: string;
  businessProfile: ReturnType<typeof getWorkspaceBusinessProfile>;
  architecture: WhatsAppRuntimeArchitecture;
  unifiedCtx: Awaited<ReturnType<typeof buildUnifiedContext>>;
  conversationHistory: Array<{ role: "user" | "assistant" | "system"; content: string }>;
}) {
  const startedAt = Date.now();
  const prompt = buildDirectWhatsAppAdvisorPrompt({
    basePrompt: input.basePrompt,
    workspaceName: input.workspaceName,
    businessProfile: input.businessProfile,
  });
  const databaseContext = buildPriorityTruncatedReferenceContext(
    input.unifiedCtx,
    5_600
  );
  const priyaMemorySessionKey = buildPriyaMemorySessionKeyFromEnv({
    workspaceId: input.workspaceId,
    phone: input.unifiedCtx.leadProfile.phone,
  });
  const priyaMemoryContext = formatPriyaMemoryForPrompt(
    buildCompactPriyaMemory(input.unifiedCtx, priyaMemorySessionKey)
  );
  const directContext = [
    priyaMemoryContext,
    "",
    "APP DATABASE CONTEXT:",
    databaseContext,
  ].join("\n");
  const liveTools = createPriyaWhatsAppLiveTools({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    latestUserMessage: input.messageContent,
    architecture: input.architecture,
    compactMemory: buildCompactPriyaMemory(input.unifiedCtx, priyaMemorySessionKey),
  });
  const liveToolAgentRun = await runToolAgent<QualificationResult>({
    provider: input.runtimeAiConfig.provider,
    apiKey: input.runtimeAiConfig.apiKey,
    model: input.runtimeAiConfig.model,
    systemPrompt: buildDirectPriyaLiveToolSystemPrompt(prompt),
    referenceContext: directContext,
    conversationHistory: input.conversationHistory,
    tools: liveTools,
    maxToolRounds: 3,
    maxOutputTokens: 850,
    temperature: 0.25,
    toolChoice: "auto",
    parallelToolCalls: false,
    fallbackFinalizer: (plainText) =>
      buildFallbackQualificationResult(plainText || input.messageContent),
  });
  const qualification = liveToolAgentRun.finalPayload;

  logger.info("handleIncomingMessage.directAdvisorQualificationCompleted", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    provider: input.runtimeAiConfig.provider,
    model: input.runtimeAiConfig.model,
    durationMs: Date.now() - startedAt,
    status: qualification.status,
    nextAction: qualification.nextAction,
    knowledgeMatchCount: input.unifiedCtx.knowledgeMatches.length,
    priyaMemorySessionKey,
    liveToolNames: liveToolAgentRun.executedTools.map((tool) => tool.name),
  });

  return {
    ...qualification,
    priyaLiveExecutedTools: liveToolAgentRun.executedTools,
  } satisfies QualificationResult;
}

function buildDirectPriyaLiveToolSystemPrompt(basePrompt: string) {
  return [
    basePrompt,
    "",
    "LIVE PRIYA TOOL MODE:",
    "- You may execute only these app-owned tools: lookupLeadContext, lookupKnowledge, requestImageSend, requestHumanHandoff.",
    "- Use tools yourself when the latest lead message needs memory, factual workspace knowledge, an image, or human handoff.",
    "- Do not put pending side effects only in final toolRequests. If a supported tool is needed, call it before finalizing.",
    "- Do not use tools for durable lead status, durable score, AI calls, bookings, consultant assignment, sequence enrollment, CRM sync, or workflow routing.",
    "- Always finish by calling finalizePriyaWhatsAppTurn exactly once with the simplified Priya JSON fields.",
    "- The app will send only the final reply field to WhatsApp and will validate every tool result.",
  ].join("\n");
}

function buildWhatsAppToolAgentReferenceContext(
  unifiedCtx: Awaited<ReturnType<typeof buildUnifiedContext>>
) {
  return buildPriorityTruncatedReferenceContext(
    unifiedCtx,
    WHATSAPP_REFERENCE_CONTEXT_MAX_CHARS
  );
}

/**
 * Builds reference context with priority-based truncation.
 * Memory and lead profile are HIGH priority and get reserved space.
 * Knowledge context is LOW priority and gets the remaining budget.
 * This prevents memory truncation that causes the greeting-restart bug.
 */
function buildPriorityTruncatedReferenceContext(
  ctx: Awaited<ReturnType<typeof buildUnifiedContext>>,
  maxChars: number
) {
  const MEMORY_RESERVED_CHARS = 800;

  // High priority: Lead profile (always included, never truncated)
  const assignedConsultant = ctx.leadProfile.assignedConsultant;
  const leadProfileSection = `LEAD PROFILE:\n- Name: ${ctx.leadProfile.name}\n- Company: ${ctx.leadProfile.company}\n- Score: ${ctx.leadProfile.score}/100\n- Status: ${ctx.leadProfile.status}${ctx.leadProfile.tags.length > 0 ? `\n- Tags: ${ctx.leadProfile.tags.join(", ")}` : ""}\n\nASSIGNED CONSULTANT:\n${assignedConsultant ? [`- Name: ${assignedConsultant.name}`, assignedConsultant.title ? `- Role: ${assignedConsultant.title}` : "", assignedConsultant.phone ? `- Phone: ${assignedConsultant.phone}` : "", assignedConsultant.email ? `- Email: ${assignedConsultant.email}` : ""].filter(Boolean).join("\n") : "- No consultant assigned yet."}`;

  // High priority: Memory context (reserved budget, not easily truncated)
  let memorySection = "";
  if (ctx.interactionMemoryContext) {
    memorySection = compactPromptText(
      `INTERACTION MEMORY:\n${ctx.interactionMemoryContext}`,
      MEMORY_RESERVED_CHARS
    );
  } else if (ctx.leadMemory?.summary) {
    const memoryLines = [
      `Summary: ${ctx.leadMemory.summary}`,
      ctx.leadMemory.latestUserIntent ? `Latest intent: ${ctx.leadMemory.latestUserIntent}` : "",
      ctx.leadMemory.relationshipStage ? `Relationship stage: ${ctx.leadMemory.relationshipStage}` : "",
      ctx.leadMemory.nextBestAction ? `Suggested next step: ${ctx.leadMemory.nextBestAction}` : "",
    ].filter(Boolean);
    memorySection = compactPromptText(
      `LEAD MEMORY:\n${memoryLines.join("\n")}`,
      MEMORY_RESERVED_CHARS
    );
  }

  // Medium priority: Call context
  let callSection = "";
  if (ctx.callContext) {
    callSection = `PREVIOUS CALL OUTCOMES:\n${ctx.callContext}`;
  }

  // Medium priority: Temporal context
  const temporalSection = buildTemporalContextSection(ctx);

  // Low priority: Knowledge context (gets whatever space remains)
  let knowledgeSection = "";
  if (ctx.knowledgeContext) {
    knowledgeSection = `KNOWLEDGE BASE:\n${ctx.knowledgeContext}`;
  }

  // Build priority-ordered sections
  const highPrioritySections = [leadProfileSection, memorySection].filter(Boolean);
  const medPrioritySections = [callSection, temporalSection].filter(Boolean);
  const lowPrioritySections = [knowledgeSection].filter(Boolean);

  const highPriorityText = highPrioritySections.join("\n\n---\n\n");
  const medPriorityText = medPrioritySections.join("\n\n---\n\n");

  // Calculate remaining budget for low priority
  const usedChars = highPriorityText.length + medPriorityText.length + 20; // separators
  const remainingBudget = Math.max(200, maxChars - usedChars);
  const lowPriorityText = lowPrioritySections.length > 0
    ? compactPromptText(lowPrioritySections.join("\n\n---\n\n"), remainingBudget)
    : "";

  const allSections = [highPriorityText, medPriorityText, lowPriorityText].filter(Boolean);
  return allSections.join("\n\n---\n\n");
}

function buildTemporalContextSection(
  ctx: Awaited<ReturnType<typeof buildUnifiedContext>>
) {
  const tc = ctx.temporalContext;
  const parts = [
    `- Current datetime: ${tc.currentDateTime}`,
    `- Current date: ${tc.currentDate}`,
  ];
  if (tc.lastInboundAt) parts.push(`- Last inbound at: ${tc.lastInboundAt}`);
  if (tc.lastOutboundAt) parts.push(`- Last outbound at: ${tc.lastOutboundAt}`);
  if (tc.lastCallAt) parts.push(`- Last AI call at: ${tc.lastCallAt}`);
  if (tc.lastCallOutcome) parts.push(`- Last AI call outcome: ${tc.lastCallOutcome}`);
  if (tc.daysSinceLastInbound !== undefined) parts.push(`- Days since last inbound: ${tc.daysSinceLastInbound}`);
  if (tc.daysSinceLastOutbound !== undefined) parts.push(`- Days since last outbound: ${tc.daysSinceLastOutbound}`);
  if (tc.daysSinceLastCall !== undefined) parts.push(`- Days since last call: ${tc.daysSinceLastCall}`);
  return `TEMPORAL CONTEXT:\n${parts.join("\n")}`;
}

function compactPromptText(text: string, maxChars: number) {
  if (text.length <= maxChars) {
    return text;
  }

  return `${text.slice(0, maxChars).trim()}\n\n[Context trimmed for faster WhatsApp response. Use tools for exact knowledge-base details.]`;
}

async function detectStaleInboundTurn(input: {
  conversationId: string;
  inboundExternalMessageId?: string | null;
}) {
  if (!input.inboundExternalMessageId) {
    return { skip: false as const };
  }

  const [currentMessage, latestUserMessage] = await Promise.all([
    prisma.message.findUnique({
      where: { whatsappMsgId: input.inboundExternalMessageId },
      select: {
        id: true,
        createdAt: true,
      },
    }),
    prisma.message.findFirst({
      where: {
        conversationId: input.conversationId,
        role: "USER",
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        content: true,
        whatsappMsgId: true,
        createdAt: true,
      },
    }),
  ]);

  if (
    !currentMessage ||
    !latestUserMessage ||
    latestUserMessage.id === currentMessage.id ||
    latestUserMessage.createdAt < currentMessage.createdAt
  ) {
    return { skip: false as const };
  }

  return {
    skip: true as const,
    latestInboundExternalMessageId: latestUserMessage.whatsappMsgId || null,
    latestInboundPreview: latestUserMessage.content.slice(0, 160),
  };
}

async function selectDeterministicWhatsAppTurn(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  messageContent: string;
  contactName?: string;
  architecture: ReturnType<typeof getWorkspaceAgentArchitecture>;
  conversationHistory: Array<{ role: "user" | "assistant" | "system"; content: string }>;
}): Promise<{
  deterministicMemoryTurn: Awaited<ReturnType<typeof buildDeterministicMemoryRecallTurn>>;
  deterministicAssetTurn: Awaited<ReturnType<typeof buildDeterministicAssetTurn>>;
  fastPathQualification: QualificationResult | null;
}> {
  const fastPathQualification = buildFastPathQualificationResult(
    input.messageContent,
    input.contactName,
    input.conversationHistory
  );
  if (fastPathQualification) {
    return {
      deterministicMemoryTurn: null,
      deterministicAssetTurn: null,
      fastPathQualification,
    };
  }

  const deterministicMemoryTurn = await buildDeterministicMemoryRecallTurn({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    messageContent: input.messageContent,
    contactName: input.contactName,
  });

  const deterministicAssetTurn =
    deterministicMemoryTurn
      ? null
      : input.architecture.orchestration.useBusinessAssets &&
          input.architecture.whatsappQualification.allowAssetSelection
      ? await buildDeterministicAssetTurn({
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          messageContent: input.messageContent,
          contactName: input.contactName,
          conversationHistory: input.conversationHistory,
        })
      : null;

  return {
    deterministicMemoryTurn,
    deterministicAssetTurn,
    fastPathQualification: null,
  };
}

async function buildDeterministicAssetTurn(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  messageContent: string;
  contactName?: string;
  conversationHistory: Array<{ role: "user" | "assistant" | "system"; content: string }>;
}): Promise<{
  qualification: QualificationResult;
  executedTools: AgentToolExecutionRecord[];
} | null> {
  const assetIntent = detectAssetSendIntent(
    input.messageContent,
    input.conversationHistory
  );
  if (!assetIntent) {
    return null;
  }

  const executedTools: AgentToolExecutionRecord[] = [];
  const listStartedAt = Date.now();
  const assets = await listWorkspaceAssetCatalog(input.workspaceId, {
    query: assetIntent.query,
    tagHints: assetIntent.tagHints,
    limit: 5,
  });
  const listedAssets = assets.map((asset) => ({
    id: asset.id,
    title: asset.title,
    description: asset.description,
    usageGuide: asset.usageGuide,
    tags: asset.tags,
  }));

  executedTools.push({
    name: "listBusinessAssets",
    arguments: {
      query: assetIntent.query,
      tagHints: assetIntent.tagHints,
      maxResults: 5,
      deterministic: true,
    },
    result: {
      assets: listedAssets,
      deterministic: true,
    },
    executedAt: new Date().toISOString(),
    durationMs: Date.now() - listStartedAt,
  });

  const selectedAsset = listedAssets[0];
  if (!selectedAsset) {
    return null;
  }

  const confirmation = buildAssetConfirmationReply(
    selectedAsset.title,
    input.contactName
  );
  const finalPayload: QualificationResult = {
    score: 45,
    status: "INTERESTED",
    reasoning:
      "The lead explicitly requested a business image asset, so the server selected the best matching active asset and staged it for WhatsApp delivery.",
    extractedInfo: {
      needs: [assetIntent.query],
    },
    nextAction: "ASK_MORE",
    suggestedResponse: confirmation,
    assetId: selectedAsset.id,
    assetCaption: null,
  };

  executedTools.push(
    buildSyntheticToolRecord("sendBusinessImage", {
      assetId: selectedAsset.id,
      caption: null,
      deterministic: true,
    }, {
      accepted: true,
      assetId: selectedAsset.id,
      deterministic: true,
    }),
    buildSyntheticToolRecord("replyToLead", {
      message: confirmation,
      assetId: selectedAsset.id,
      deterministic: true,
    }, {
      accepted: true,
      replyLength: confirmation.length,
      assetId: selectedAsset.id,
      deterministic: true,
    }),
    buildSyntheticToolRecord("finalizeConversationTurn", {
      score: finalPayload.score,
      status: finalPayload.status,
      reasoning: finalPayload.reasoning,
      extractedInfo: finalPayload.extractedInfo,
      nextAction: finalPayload.nextAction,
      deterministic: true,
    }, {
      accepted: true,
      status: finalPayload.status,
      nextAction: finalPayload.nextAction,
      assetId: selectedAsset.id,
      deterministic: true,
    })
  );

  return {
    qualification: finalPayload,
    executedTools,
  };
}

function buildSyntheticToolRecord(
  name: string,
  args: Record<string, unknown>,
  result: Record<string, unknown>
): AgentToolExecutionRecord {
  return {
    name,
    arguments: args,
    result,
    executedAt: new Date().toISOString(),
    durationMs: 0,
  };
}

async function buildDeterministicMemoryRecallTurn(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  messageContent: string;
  contactName?: string;
}): Promise<{
  qualification: QualificationResult;
  executedTools: AgentToolExecutionRecord[];
  memory: LeadInteractionMemory;
} | null> {
  const memoryIntent = detectInteractionMemoryIntent(input.messageContent);
  if (!memoryIntent) {
    return null;
  }

  const startedAt = Date.now();
  let memory: LeadInteractionMemory;
  try {
    memory = await getLeadInteractionMemory({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId:
        memoryIntent === "last_sent" ? input.conversationId : undefined,
      recentMessageLimit: 50,
      oldestMessageLimit: 10,
      outboundLimit: 15,
      callLimit: 6,
      bookingLimit: 6,
      timelineLimit: 12,
    });
  } catch (error) {
    logger.warn("handleIncomingMessage.deterministicMemoryPathFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      error,
    });
    return null;
  }

  const reply = buildInteractionMemoryReply({
    memory,
    intent: memoryIntent,
    contactName: input.contactName,
  });
  if (!reply) {
    return null;
  }

  const qualification: QualificationResult = {
    score: 45,
    status: "INTERESTED",
    reasoning:
      "The lead asked about prior interaction context, so the server retrieved saved interaction memory and answered from the stored conversation/action history.",
    extractedInfo: {},
    nextAction: "ASK_MORE",
    suggestedResponse: reply,
    assetId: null,
  };

  const executedTools: AgentToolExecutionRecord[] = [
    {
      name: "lookupInteractionMemory",
      arguments: {
        query: input.messageContent,
        deterministic: true,
      },
      result: {
        deterministic: true,
        totals: memory.totals,
        lastAssistantAction: memory.lastAssistantAction,
        recentMessageCount: memory.recentMessages.length,
        oldestMessageCount: memory.oldestMessages.length,
      },
      executedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
    },
    buildSyntheticToolRecord(
      "replyToLead",
      {
        message: reply,
        deterministic: true,
      },
      {
        accepted: true,
        replyLength: reply.length,
        deterministic: true,
      }
    ),
    buildSyntheticToolRecord(
      "finalizeConversationTurn",
      {
        score: qualification.score,
        status: qualification.status,
        reasoning: qualification.reasoning,
        extractedInfo: qualification.extractedInfo,
        nextAction: qualification.nextAction,
        deterministic: true,
      },
      {
        accepted: true,
        status: qualification.status,
        nextAction: qualification.nextAction,
        deterministic: true,
      }
    ),
  ];

  return {
    qualification,
    executedTools,
    memory,
  };
}

function detectInteractionMemoryIntent(messageContent: string) {
  const message = normalizeInboundText(messageContent).toLowerCase();
  if (!message) {
    return null;
  }

  const asksAboutLastSent =
    /\b(what|which|where|when)\b.{0,50}\b(send|sent|share|shared|show|shown|showed)\b/i.test(
      message
    ) ||
    /\b(send|sent|share|shared|show|shown|showed)\b.{0,50}\b(just now|above|last|previous|before|earlier)\b/i.test(
      message
    ) ||
    /\b(last|previous|above)\b.{0,30}\b(image|photo|picture|logo|brochure|message|reply)\b/i.test(
      message
    );

  if (asksAboutLastSent) {
    return "last_sent" as const;
  }

  const asksAboutConversationMemory =
    /\b(remember|memory|past conversations?|previous conversations?|older conversations?|old conversations?|past chats?|previous chats?|earlier chats?|chat history|what did we discuss|what we discussed|before this|earlier)\b/i.test(
      message
    );

  if (asksAboutConversationMemory) {
    return "conversation_summary" as const;
  }

  return null;
}

function buildInteractionMemoryReply(input: {
  memory: LeadInteractionMemory;
  intent: "last_sent" | "conversation_summary";
  contactName?: string;
}) {
  const firstName =
    typeof input.contactName === "string" && input.contactName.trim()
      ? input.contactName.trim().split(/\s+/)[0]
      : input.memory.lead.name.split(/\s+/)[0] || "";

  if (input.intent === "last_sent") {
    const action = input.memory.lastAssistantAction;
    if (!action) {
      return `${firstName ? `${firstName}, ` : ""}I do not see any previous assistant message or media sent in this chat yet.`;
    }

    if (action.kind === "image_sent") {
      const assetTitle = action.assetTitle || action.content || "the image";
      const normalizedTitle = assetTitle.toLowerCase().includes("logo")
        ? "the brand logo"
        : `the ${assetTitle}`;
      return `${firstName ? `${firstName}, ` : ""}I just sent ${normalizedTitle} here on WhatsApp.`;
    }

    if (action.kind === "text_sent" && action.content) {
      return `${firstName ? `${firstName}, ` : ""}my last message was: "${truncateForLeadReply(action.content, 220)}"`;
    }

    return `${firstName ? `${firstName}, ` : ""}I can see the previous interaction, but I do not have a clean label for the last sent item.`;
  }

  const summaryParts: string[] = [];
  if (input.memory.durableMemory?.summary) {
    summaryParts.push(input.memory.durableMemory.summary);
  }

  const latestUserMessages = input.memory.recentMessages
    .filter((message) => message.role === "USER")
    .slice(-3)
    .map((message) => message.content);
  if (latestUserMessages.length > 0) {
    summaryParts.push(`Recently, you said: ${latestUserMessages.join(" | ")}`);
  }

  if (input.memory.lastAssistantAction?.description) {
    summaryParts.push(`My last action: ${input.memory.lastAssistantAction.description}`);
  }

  if (input.memory.callLogs[0]?.summary) {
    summaryParts.push(`Latest call summary: ${input.memory.callLogs[0].summary}`);
  }

  if (summaryParts.length === 0) {
    return `${firstName ? `${firstName}, ` : ""}I can see this WhatsApp thread, but I do not have enough older context saved yet.`;
  }

  return `${firstName ? `${firstName}, ` : ""}yes, I can refer to our saved WhatsApp and call context. ${summaryParts
    .map((part) => truncateForLeadReply(part, 180))
    .join(" ")}`;
}

function detectAssetSendIntent(
  messageContent: string,
  conversationHistory: Array<{ role: "user" | "assistant" | "system"; content: string }>
) {
  const message = normalizeInboundText(messageContent);
  if (!message) {
    return null;
  }

  const lowerMessage = message.toLowerCase();
  const visualTerm = matchVisualAssetTerm(lowerMessage);
  const hasSendVerb = /\b(send|share|show|give|attach|drop|whatsapp|here)\b/i.test(
    lowerMessage
  );
  if (visualTerm && hasSendVerb) {
    return {
      query: buildAssetSearchQuery(lowerMessage, visualTerm),
      tagHints: buildAssetTagHints(lowerMessage, visualTerm),
    };
  }

  if (!isShortAssetConfirmation(lowerMessage)) {
    return null;
  }

  const lastAssistantMessage = [...conversationHistory]
    .reverse()
    .find((entry) => entry.role === "assistant")?.content || "";
  const assistantLower = lastAssistantMessage.toLowerCase();
  const previousVisualTerm = matchVisualAssetTerm(assistantLower);
  if (
    !previousVisualTerm ||
    !/\b(send|share|whatsapp|email|address|here)\b/i.test(assistantLower)
  ) {
    return null;
  }

  return {
    query: buildAssetSearchQuery(assistantLower, previousVisualTerm),
    tagHints: buildAssetTagHints(assistantLower, previousVisualTerm),
  };
}

function matchVisualAssetTerm(text: string) {
  const match = text.match(
    /\b(brand logo|company logo|logo|brochure|floor plan|floorplan|layout|image|photo|picture|visual|creative|banner)\b/i
  );
  return match?.[1]?.toLowerCase().replace(/\s+/g, " ") || null;
}

function buildAssetSearchQuery(text: string, visualTerm: string) {
  if (text.includes("brand") && visualTerm.includes("logo")) {
    return "brand logo";
  }
  if (text.includes("company") && visualTerm.includes("logo")) {
    return "company logo";
  }
  return visualTerm;
}

function buildAssetTagHints(text: string, visualTerm: string) {
  const hints = new Set<string>([visualTerm.replace(/\s+/g, "-")]);
  for (const term of [
    "logo",
    "brand",
    "brochure",
    "floor",
    "layout",
    "photo",
    "image",
  ]) {
    if (text.includes(term)) {
      hints.add(term);
    }
  }
  return Array.from(hints);
}

function isShortAssetConfirmation(message: string) {
  return /^(here|send here|share here|on whatsapp|whatsapp|yes|yeah|yep|sure|ok|okay|please do|do it)[\s!.]*$/i.test(
    message
  );
}

function buildAssetConfirmationReply(assetTitle: string, contactName?: string) {
  const firstName =
    typeof contactName === "string" && contactName.trim()
      ? ` ${contactName.trim().split(/\s+/)[0]}`
      : "";
  const title = assetTitle.toLowerCase().includes("logo")
    ? "logo"
    : assetTitle;

  return `Sent${firstName} - I shared the ${title} here on WhatsApp.`;
}

function buildFastPathQualificationResult(
  messageContent: string,
  contactName?: string,
  conversationHistory: Array<{ role: "user" | "assistant" | "system"; content: string }> = []
): QualificationResult | null {
  const message = normalizeInboundText(messageContent);
  const contextualShortReply = buildContextualShortReplyQualificationResult(
    message,
    conversationHistory
  );
  if (contextualShortReply) {
    return contextualShortReply;
  }

  if (
    !message ||
    message.length > 80 ||
    hasActionableWhatsAppIntent(message) ||
    isContextualShortReply(message, conversationHistory)
  ) {
    return null;
  }

  // CRITICAL: If the conversation already has assistant messages, the lead has
  // already been greeted. Never use the fast path — let the AI agent handle it
  // with full memory and conversation context to avoid repeating greetings.
  const hasAssistantMessages = conversationHistory.some(
    (entry) => entry.role === "assistant"
  );
  if (hasAssistantMessages) {
    return null;
  }

  // Also skip fast path if there are more than 2 user messages — this is an
  // ongoing conversation, not a first-touch greeting.
  const userMessageCount = conversationHistory.filter(
    (entry) => entry.role === "user"
  ).length;
  if (userMessageCount > 2) {
    return null;
  }

  const firstName =
    typeof contactName === "string" && contactName.trim()
      ? contactName.trim().split(/\s+/)[0]
      : "";
  const greeting = firstName ? `Hi ${firstName}` : "Hi";

  if (isSimpleGreeting(message)) {
    return {
      score: 35,
      status: "NEEDS_MORE_INFO",
      reasoning:
        "Fast path used for a first-touch greeting with no business-specific request.",
      extractedInfo: {},
      nextAction: "ASK_MORE",
      suggestedResponse: `${greeting}, thanks for reaching out. Are you looking to buy, rent/lease, or need property-management help in Hyderabad?`,
      assetId: null,
    };
  }

  if (isSimpleAcknowledgement(message)) {
    return {
      score: 35,
      status: "NEEDS_MORE_INFO",
      reasoning:
        "Fast path used for a first-touch acknowledgement with no new business-specific request.",
      extractedInfo: {},
      nextAction: "ASK_MORE",
      suggestedResponse:
        "You are welcome. Would you like project details, pricing guidance, a site visit, or property-management support?",
      assetId: null,
    };
  }

  if (message.length <= 20) {
    return {
      score: 35,
      status: "NEEDS_MORE_INFO",
      reasoning:
        "Fast path used for a very short first-touch non-actionable WhatsApp message.",
      extractedInfo: {},
      nextAction: "ASK_MORE",
      suggestedResponse: `${greeting}, I am here to help. Are you exploring a property to buy, rent/lease, or manage?`,
      assetId: null,
    };
  }

  return null;
}

function shouldUseLightContextForFastPath(messageContent: string) {
  const message = normalizeInboundText(messageContent);
  if (!message || message.length > 80 || hasActionableWhatsAppIntent(message)) {
    return false;
  }

  return (
    isSimpleGreeting(message) ||
    isSimpleAcknowledgement(message) ||
    isAffirmativeContinuation(message) ||
    message.length <= 20
  );
}

function isContextualShortReply(
  message: string,
  conversationHistory: Array<{ role: "user" | "assistant" | "system"; content: string }>
) {
  if (
    !isSimpleAcknowledgement(message) &&
    !isShortAssetConfirmation(message) &&
    !isAffirmativeContinuation(message)
  ) {
    return false;
  }

  const lastAssistantMessage = [...conversationHistory]
    .reverse()
    .find((entry) => entry.role === "assistant")?.content || "";
  if (!lastAssistantMessage) {
    return false;
  }

  return /\b(send|share|book|call|meeting|site visit|email|whatsapp|which|what|when|where|do you want|are you looking|looking to|need help|property-management)\b/i.test(
    lastAssistantMessage
  );
}

function isAffirmativeContinuation(message: string) {
  return /^(yes|yeah|yep|sure|ok|okay)(\s+(i|we)\s+(do|need|want))?(\s+please)?[\s!.]*$/i.test(
    message
  ) || /^(i|we)\s+(do|need|want)(\s+.+)?[\s!.]*$/i.test(message);
}

function normalizeInboundText(messageContent: string) {
  return String(messageContent || "")
    .trim()
    .replace(/\s+/g, " ");
}

function truncateForLeadReply(value: string, maxLength: number) {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength).trim()}...`;
}

function isSimpleGreeting(message: string) {
  return /^(hi+|hii+|hello+|helo+|hey+|namaste|good\s+(morning|afternoon|evening))[\s!.]*$/i.test(
    message
  );
}

function isSimpleAcknowledgement(message: string) {
  return /^(ok+|okay|thanks?|thank you|great|nice|cool|sure|yes|yeah|yep|fine|good)[\s!.]*$/i.test(
    message
  );
}

function hasActionableWhatsAppIntent(message: string) {
  const normalized = message.toLowerCase();

  if (/[?]/.test(normalized)) {
    return true;
  }

  if (hasPropertySearchIntent(normalized)) {
    return true;
  }

  return [
    "book",
    "call",
    "meeting",
    "site visit",
    "owner",
    "price",
    "cost",
    "budget",
    "availability",
    "available",
    "option",
    "options",
    "condition",
    "terms",
    "rise",
    "trilight",
    "project",
    "property",
    "flat",
    "villa",
    "apartment",
    "bhk",
    "sqft",
    "location",
    "kokapet",
    "neopolis",
    "financial district",
    "nri",
    "management",
    "rent",
    "lease",
    "buy",
    "sell",
    "brochure",
    "catalog",
    "tell me",
    "details",
    "send",
    "share",
    "human",
    "agent",
    "team",
  ].some((needle) => normalized.includes(needle));
}

function shouldPrefetchKnowledgeForInboundMessage(messageContent: string) {
  const message = normalizeInboundText(messageContent).toLowerCase();
  if (!message) {
    return false;
  }

  if (detectInteractionMemoryIntent(message)) {
    return false;
  }

  if (detectAssetSendIntent(message, [])) {
    return false;
  }

  if (message.includes("?")) {
    return true;
  }

  return [
    "tell me",
    "details",
    "about",
    "price",
    "pricing",
    "cost",
    "budget",
    "availability",
    "available",
    "condition",
    "terms",
    "rise",
    "trilight",
    "project",
    "property",
    "location",
    "amenities",
    "amenity",
    "configuration",
    "bhk",
    "sqft",
    "brochure",
    "catalog",
    "process",
    "policy",
    "faq",
    "contact",
    "investment",
    "nri",
    "rental",
    "management",
  ].some((needle) => message.includes(needle));
}

function buildFallbackQualificationResult(
  plainText: string
): QualificationResult {
  const parsed = parseQualificationJsonFromText(plainText);
  const response =
    redactSensitiveText(
      parsed?.suggestedResponse ||
        buildReplyForParsedQualification(parsed) ||
        plainText.trim()
    ) ||
    "Thanks for your message. Could you share a little more so I can help properly?";

    return {
      score: parsed?.score ?? 50,
      status: parsed?.status || "NEEDS_MORE_INFO",
    reasoning:
      parsed?.reasoning ||
      "Tool agent returned plain text without structured finalization.",
    extractedInfo: parsed?.extractedInfo || {},
    nextAction: parsed?.nextAction || "ASK_MORE",
      suggestedResponse: response,
      assetId: parsed?.assetId || null,
      assetCaption: parsed?.assetCaption || null,
    };
  }

function buildFailureFallbackQualificationResult(
  contactName?: string,
  latestUserMessage?: string
): QualificationResult {
  const firstName =
    typeof contactName === "string" && contactName.trim()
      ? ` ${contactName.trim().split(/\s+/)[0]}`
      : "";
  const sanitizedLatestUserMessage = latestUserMessage
    ? redactSensitiveText(latestUserMessage)
    : latestUserMessage;
  const topicHint =
    sanitizedLatestUserMessage && sanitizedLatestUserMessage !== latestUserMessage
      ? " I was working on your message."
      : buildLatestMessageHint(sanitizedLatestUserMessage);

  return {
    score: 40,
    status: "NEEDS_MORE_INFO",
    reasoning:
      "A technical fallback reply was used because the WhatsApp agent could not complete the turn normally.",
    extractedInfo: {},
    nextAction: "ASK_MORE",
    suggestedResponse: `Thanks for your message${firstName}.${topicHint} I have received it and will follow up with the right details shortly.`,
    assetId: null,
  };
}

function buildDeterministicToolContextTurn(input: {
  messageContent: string;
  contactName?: string;
  knowledgeMatches: Array<{
    title?: string | null;
    label?: string | null;
    content?: string | null;
    similarity?: number | null;
    guide?: string | null;
  }>;
}): {
  qualification: QualificationResult;
  executedTools: AgentToolExecutionRecord[];
} | null {
  const knowledgeReply = buildKnowledgeBackedFallbackReply(
    input.messageContent,
    input.knowledgeMatches
  );
  const propertyReply = buildPropertyNeedFallbackReply(input.messageContent);
  const suggestedResponse = knowledgeReply || propertyReply;

  if (!suggestedResponse) {
    return null;
  }

  const executedTools: AgentToolExecutionRecord[] = [];
  if (input.knowledgeMatches.length > 0) {
    executedTools.push({
      name: "lookupKnowledgeBase",
      arguments: {
        query: input.messageContent,
        maxResults: Math.min(input.knowledgeMatches.length, 5),
      },
      result: {
        matches: input.knowledgeMatches.slice(0, 5).map((match) => ({
          title: match.title || null,
          label: match.label || null,
          similarity: match.similarity ?? null,
          guide: match.guide || null,
          preview: truncateForLeadReply(
            String(match.content || "").replace(/\s+/g, " ").trim(),
            260
          ),
        })),
        source: "prefetched_runtime_context",
      },
      executedAt: new Date().toISOString(),
      durationMs: 0,
    });
  }

  return {
    qualification: {
      score: hasActionableWhatsAppIntent(input.messageContent) ? 62 : 45,
      status: hasActionableWhatsAppIntent(input.messageContent)
        ? "INTERESTED"
        : "NEEDS_MORE_INFO",
      reasoning:
        "Deterministic tool-context reply used because the configured LLM provider timed out before completing the tool turn.",
      extractedInfo: {
        needs: [input.messageContent],
        name: input.contactName,
      },
      nextAction: "ASK_MORE",
      suggestedResponse,
      assetId: null,
    },
    executedTools,
  };
}

async function attemptDirectQualificationFallback(input: {
  workspaceId: string;
  leadId: string;
  messageContent: string;
  runtimeAiConfig: {
    provider: LLMProvider;
    apiKey: string;
    model: string;
  };
  qualificationPrompt: string;
  contactName?: string;
}) {
  try {
    const fallbackContext = await buildUnifiedContext(
      input.workspaceId,
      input.leadId,
      input.messageContent,
      {
        enableKnowledgeSearch: true,
        includeInteractionMemory: true,
        includeBusinessAssets: false,
      }
    );
    const compactHistory = selectToolAgentConversationHistory(
      fallbackContext.chatHistory
    );
    const fallbackPrompt = [
      input.qualificationPrompt,
      "",
      "FALLBACK MODE:",
      "- The normal tool-calling path failed for this turn.",
      "- Return only valid JSON using the qualification schema from the base prompt.",
      "- Put the lead-facing WhatsApp answer in both message and suggestedResponse.",
      "- Include intent, summary, dataPoints, missingDataPoints, askedFor, consultantNextBestAction, and shouldTriggerCall.",
      "- Answer the latest message as helpfully as possible using the knowledge context and conversation history.",
      "- If the knowledge context is insufficient, say that briefly in suggestedResponse and offer the next best step.",
      "- Keep suggestedResponse concise and natural.",
      "- Never return plain text outside JSON.",
    ].join("\n");

    return {
      qualification: await qualifyLead(
      input.runtimeAiConfig.provider,
      input.runtimeAiConfig.apiKey,
      input.runtimeAiConfig.model,
      compactHistory,
      fallbackContext.knowledgeContext,
      fallbackPrompt,
      {
        latestUserMessage: input.messageContent,
        knowledgeSourceTitles: fallbackContext.knowledgeMatches.map(
          (match) => match.title
        ),
      }
      ),
      errorMessage: null,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.error("handleIncomingMessage.directAiFallbackFailed", error, {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      provider: input.runtimeAiConfig.provider,
      model: input.runtimeAiConfig.model,
    });
    return {
      qualification: null,
      errorMessage,
    };
  }
}

function selectToolAgentConversationHistory(
  history: Array<{ role: "user" | "assistant" | "system"; content: string }>
) {
  const recentHistory = history.slice(-12);
  const totalChars = sumConversationChars(recentHistory);

  if (totalChars <= 3600) {
    return recentHistory;
  }

  const trimmedByChars: typeof recentHistory = [];
  let selectedChars = 0;
  for (const message of [...recentHistory].reverse()) {
    const nextLength = selectedChars + message.content.length;
    if (trimmedByChars.length >= 8 || nextLength > 2400) {
      continue;
    }
    trimmedByChars.unshift(message);
    selectedChars = nextLength;
  }

  return trimmedByChars.length > 0 ? trimmedByChars : recentHistory.slice(-6);
}

function sumConversationChars(
  history: Array<{ content: string }>
) {
  return history.reduce((sum, message) => sum + message.content.length, 0);
}

function buildLatestMessageHint(latestUserMessage?: string) {
  const trimmed = String(latestUserMessage || "").trim().replace(/\s+/g, " ");
  if (!trimmed) {
    return "";
  }

  const preview = trimmed.length <= 80 ? trimmed : `${trimmed.slice(0, 77)}...`;
  return ` I was working on your message about "${preview}".`;
}

function isTransientAiRuntimeFailure(message: string | null | undefined) {
  const normalized = String(message || "").toLowerCase();
  if (!normalized) {
    return false;
  }

  return [
    "fetch failed",
    "too many requests",
    "rate limit",
    "429",
    "timed out",
    "timeout",
    "temporarily unavailable",
    "service unavailable",
    "server had an error",
    "internal server error",
    "500",
    "bad gateway",
    "gateway timeout",
    "overloaded",
    "econnreset",
    "enotfound",
    "socket hang up",
  ].some((needle) => normalized.includes(needle));
}

function findToolResult(
  executedTools: Array<{ name: string; result: unknown }>,
  toolName: string
) {
  const match = [...executedTools]
    .reverse()
    .find((tool) => tool.name === toolName);

  if (!match || !match.result || typeof match.result !== "object") {
    return null;
  }

  return match.result as Record<string, any>;
}

function readQualificationAssetCaption(qualification: QualificationResult) {
  const value = (qualification as QualificationResult & {
    assetCaption?: unknown;
  }).assetCaption;

  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function mapQualificationToAutomationStatus(
  qualification: QualificationResult
) {
  if (
    qualification.status === "NOT_INTERESTED" ||
    qualification.nextAction === "DISQUALIFY"
  ) {
    return "STOPPED";
  }

  return "ACTIVE";
}

function parseQualificationJsonFromText(text: string) {
  const trimmed = text.trim();
  if (!trimmed) {
    return null;
  }

  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [
    fencedMatch?.[1]?.trim(),
    trimmed.startsWith("{") ? trimmed : null,
    findFirstBalancedJsonObject(trimmed),
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const candidate of candidates) {
    const parsed = safeParseQualificationCandidate(candidate);
    if (parsed) {
      return parsed;
    }
  }

  return null;
}

function safeParseQualificationCandidate(candidate: string) {
  try {
    const parsed = JSON.parse(candidate.trim()) as Record<string, unknown>;
    const hasQualificationShape =
      "score" in parsed ||
      "status" in parsed ||
      "reasoning" in parsed ||
      "extractedInfo" in parsed ||
      "nextAction" in parsed ||
      "message" in parsed ||
      "suggestedResponse" in parsed;

    if (!hasQualificationShape) {
      return null;
    }

    return {
      score: clampQualificationScore(parsed.score),
      status: normalizeQualificationStatus(parsed.status),
      reasoning:
        typeof parsed.reasoning === "string" ? parsed.reasoning.trim() : "",
      extractedInfo: normalizeQualificationExtractedInfo(parsed.extractedInfo),
      nextAction: normalizeQualificationNextAction(parsed.nextAction),
      message:
        typeof parsed.message === "string"
          ? parsed.message.trim()
          : typeof parsed.suggestedResponse === "string"
            ? parsed.suggestedResponse.trim()
            : "",
      suggestedResponse:
        typeof parsed.suggestedResponse === "string"
          ? parsed.suggestedResponse.trim()
          : typeof parsed.message === "string"
            ? parsed.message.trim()
            : "",
      assetId:
        typeof parsed.assetId === "string" && parsed.assetId.trim()
          ? parsed.assetId.trim()
          : null,
      assetCaption:
        typeof parsed.assetCaption === "string" && parsed.assetCaption.trim()
          ? parsed.assetCaption.trim()
          : null,
    } satisfies QualificationResult;
  } catch {
    return null;
  }
}

function findFirstBalancedJsonObject(text: string) {
  const start = text.indexOf("{");
  if (start === -1) {
    return null;
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < text.length; index += 1) {
    const char = text[index];

    if (escaped) {
      escaped = false;
      continue;
    }

    if (char === "\\") {
      escaped = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      continue;
    }

    if (inString) {
      continue;
    }

    if (char === "{") {
      depth += 1;
    }

    if (char === "}") {
      depth -= 1;
    }

    if (depth === 0) {
      return text.slice(start, index + 1).trim();
    }
  }

  return null;
}

function isInternalJsonPayload(value: string) {
  if (parseQualificationJsonFromText(value)) {
    return true;
  }

  return /"?\b(score|status|reasoning|extractedInfo|nextAction|suggestedResponse|dataPoints|missingDataPoints|consultantNextBestAction|shouldTriggerCall|reply|collectedData|leadSummary|scoreSignal|statusSignal|handoffRequested|toolRequests)\b"?\s*:/i.test(
    value
  );
}

function stripInternalJsonFromLeadReply(value: string) {
  const withoutFencedJson = value.replace(
    /```(?:json)?\s*[\s\S]*?```/gi,
    ""
  );
  const balancedJson = findFirstBalancedJsonObject(withoutFencedJson);
  return (balancedJson
    ? withoutFencedJson.replace(balancedJson, "")
    : withoutFencedJson
  )
    .trim()
    .replace(/\n{3,}/g, "\n\n");
}

function buildReplyForParsedQualification(
  parsed: QualificationResult | null
) {
  if (!parsed) {
    return "";
  }

  const explicitReply =
    typeof parsed.suggestedResponse === "string" && parsed.suggestedResponse.trim()
      ? stripInternalJsonFromLeadReply(parsed.suggestedResponse)
      : typeof parsed.message === "string" && parsed.message.trim()
        ? stripInternalJsonFromLeadReply(parsed.message)
        : "";
  if (explicitReply && !isInternalJsonPayload(explicitReply)) {
    return explicitReply;
  }

  if (parsed.nextAction === "BOOK_CALL") {
    return "Thanks, I have your preferred call details noted. Our team will get in touch to confirm the meeting shortly.";
  }

  if (parsed.status === "QUALIFIED" || parsed.status === "INTERESTED") {
    return "Thanks, I have noted your details. What would you like to know next?";
  }

  return "Thanks for sharing that. Could you share a little more so I can help properly?";
}

function clampQualificationScore(value: unknown) {
  const numeric = Number(value);
  return Number.isFinite(numeric)
    ? Math.max(0, Math.min(100, Math.round(numeric)))
    : 50;
}

function normalizeQualificationStatus(
  value: unknown
): QualificationResult["status"] {
  const normalized = String(value || "").toUpperCase();
  if (
    normalized === "QUALIFIED" ||
    normalized === "INTERESTED" ||
    normalized === "NOT_INTERESTED" ||
    normalized === "NEEDS_MORE_INFO"
  ) {
    return normalized;
  }

  return "NEEDS_MORE_INFO";
}

function normalizeQualificationNextAction(
  value: unknown
): QualificationResult["nextAction"] {
  const normalized = String(value || "").toUpperCase();
  if (
    normalized === "BOOK_CALL" ||
    normalized === "FOLLOW_UP" ||
    normalized === "DISQUALIFY" ||
    normalized === "ASK_MORE"
  ) {
    return normalized;
  }

  return "ASK_MORE";
}

function normalizeQualificationExtractedInfo(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const record = value as Record<string, unknown>;
  const extractedInfo: QualificationResult["extractedInfo"] = {};
  for (const key of ["name", "email", "company", "budget", "timeline"] as const) {
    const field = record[key];
    if (typeof field === "string" && field.trim()) {
      extractedInfo[key] = field.trim();
    }
  }

  for (const key of ["needs", "objections"] as const) {
    const field = record[key];
    if (Array.isArray(field)) {
      extractedInfo[key] = field
        .map((entry) => String(entry).trim())
        .filter(Boolean);
    }
  }

  return extractedInfo;
}

function shouldAutoBookFromQualification(
  qualification: QualificationResult,
  architecture: Awaited<ReturnType<typeof getWorkspaceAgentArchitecture>>
) {
  return (
    architecture.whatsappQualification.allowAutoBooking &&
    qualification.nextAction === "BOOK_CALL" &&
    (qualification.status === "QUALIFIED" ||
      qualification.status === "INTERESTED" ||
      qualification.score >= 70)
  );
}

async function createAutomaticBookingToolRecord(input: {
  workspaceId: string;
  leadId: string;
  contactName?: string;
  latestUserMessage: string;
  qualification: QualificationResult;
}): Promise<AgentToolExecutionRecord> {
  const startedAt = Date.now();
  const bookingArgs = buildBookingArgumentsFromQualification(input);
  try {
    const bookingResult = await bookLeadUsingCalendar({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      attendeeName: bookingArgs.attendeeName,
      attendeeEmail: bookingArgs.attendeeEmail,
      preferredDate: bookingArgs.preferredDate,
      preferredTimeWindow: bookingArgs.preferredTimeWindow,
      preferredTime: bookingArgs.preferredTime,
      notes: bookingArgs.notes,
      source: "WHATSAPP",
    });

    return {
      name: "bookCustomerAppointment",
      arguments: bookingArgs,
      result: {
        success: bookingResult.success,
        alreadyBooked: bookingResult.alreadyBooked || false,
        autoRepaired: true,
        booking: bookingResult.booking
          ? {
              id: bookingResult.booking.id,
              startTime: bookingResult.booking.startTime,
              endTime: bookingResult.booking.endTime,
              meetingLink: bookingResult.booking.meetingLink,
            }
          : null,
        message:
          bookingResult.success && bookingResult.booking
            ? `Booked for ${bookingResult.booking.startTime.toISOString()}.`
            : bookingResult.reason || "Booking could not be completed.",
      },
      executedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    logger.error("handleIncomingMessage.autoBookingRepairFailed", error, {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
    });
    return {
      name: "bookCustomerAppointment",
      arguments: bookingArgs,
      result: {
        success: false,
        autoRepaired: true,
        error: error instanceof Error ? error.message : String(error),
      },
      executedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
    };
  }
}

function buildBookingArgumentsFromQualification(input: {
  contactName?: string;
  latestUserMessage: string;
  qualification: QualificationResult;
}) {
  const timeline = input.qualification.extractedInfo.timeline || "";
  const combined = `${timeline}\n${input.latestUserMessage}`;
  const attendeeName =
    input.qualification.extractedInfo.name || input.contactName || undefined;
  const attendeeEmail = input.qualification.extractedInfo.email || undefined;

  return {
    preferredDate: extractPreferredDate(combined) || undefined,
    preferredTimeWindow: inferPreferredTimeWindow(combined),
    preferredTime: extractPreferredTime(combined) || undefined,
    attendeeName,
    attendeeEmail,
    notes: [
      "Auto-created after the WhatsApp agent identified booking intent but did not call the booking tool.",
      input.qualification.reasoning,
      input.latestUserMessage ? `Latest message: ${input.latestUserMessage}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

function buildLeadFacingReply(input: {
  qualification: QualificationResult;
  bookingResult: Record<string, any> | null;
  contactName?: string;
  latestUserMessage?: string;
  knowledgeMatches?: Array<{
    title?: string | null;
    content?: string | null;
    label?: string | null;
  }>;
}) {
  const rawReply =
    typeof input.qualification.suggestedResponse === "string"
      ? input.qualification.suggestedResponse.trim()
      : "";

  if (input.bookingResult?.success) {
    return ensureLeadFacingReply(
      formatBookingReply(input.bookingResult, input.contactName),
      input
    );
  }

  if (isInternalJsonPayload(rawReply)) {
    const parsedFromRawReply = parseQualificationJsonFromText(rawReply);
    if (parsedFromRawReply) {
      return ensureLeadFacingReply(
        buildReplyForParsedQualification(parsedFromRawReply),
        input
      );
    }

    const strippedReply = stripInternalJsonFromLeadReply(rawReply);
    if (strippedReply && !isInternalJsonPayload(strippedReply)) {
      return ensureLeadFacingReply(strippedReply, input);
    }

    if (input.qualification.nextAction === "BOOK_CALL") {
      return ensureLeadFacingReply(
        "Thanks, I have your preferred call details noted. Our team will get in touch to confirm the meeting shortly.",
        input
      );
    }

    return ensureLeadFacingReply(
      buildReplyForParsedQualification(input.qualification),
      input
    );
  }

  return ensureLeadFacingReply(rawReply, input);
}

function ensureLeadFacingReply(
  reply: string,
  input: {
    qualification: QualificationResult;
    latestUserMessage?: string;
    knowledgeMatches?: Array<{
      title?: string | null;
      content?: string | null;
      label?: string | null;
    }>;
  }
) {
  const cleaned = redactSensitiveText(String(reply || "").trim());
  const propertyFallback = buildPropertyNeedFallbackReply(
    input.latestUserMessage || ""
  );
  if (
    propertyFallback &&
    (!cleaned ||
      isInternalJsonPayload(cleaned) ||
      isStarterQualificationReply(cleaned))
  ) {
    return propertyFallback;
  }

  if (cleaned && !isInternalJsonPayload(cleaned)) {
    return cleaned;
  }

  const knowledgeReply = buildKnowledgeBackedFallbackReply(
    input.latestUserMessage || "",
    input.knowledgeMatches || []
  );
  if (knowledgeReply) {
    return knowledgeReply;
  }

  if (input.qualification.nextAction === "BOOK_CALL") {
    return "Thanks, I have your preferred call details noted. Our team will get in touch to confirm the meeting shortly.";
  }

  return "Thanks for your message. I have received it. Could you share one more detail so I can guide you properly?";
}

function isStarterQualificationReply(reply: string) {
  return /\b(are you looking to buy|are you exploring a property|looking to buy,\s*rent\/lease|property-management help)\b/i.test(
    reply
  );
}

function buildKnowledgeBackedFallbackReply(
  latestUserMessage: string,
  knowledgeMatches: Array<{
    title?: string | null;
    content?: string | null;
    label?: string | null;
  }>
) {
  const meaningfulMatches = knowledgeMatches
    .filter((match) => match.content?.trim())
    .slice(0, 2);
  if (meaningfulMatches.length === 0) {
    return "";
  }

  const topic = extractShortTopic(latestUserMessage);
  const title = meaningfulMatches[0].title || meaningfulMatches[0].label || topic;
  const snippet = meaningfulMatches
    .map((match) => String(match.content || "").replace(/\s+/g, " ").trim())
    .join(" ")
    .slice(0, 420)
    .trim();

  if (!snippet) {
    return "";
  }

  return `${title ? `${title}: ` : ""}${snippet}${
    snippet.length >= 420 ? "..." : ""
  }\n\nWould you like pricing, layout, amenities, or availability details next?`;
}

function extractShortTopic(message: string) {
  const cleaned = message
    .replace(/\b(tell me about|what is|what are|details of|about)\b/gi, "")
    .replace(/[?.!,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return cleaned.slice(0, 80);
}


