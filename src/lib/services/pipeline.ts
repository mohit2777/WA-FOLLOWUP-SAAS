/**
 * Core service layer — replaces Inngest for all business logic execution.
 * Called directly from API routes / webhooks. No external queue dependency.
 */

import { prisma } from "@/lib/db";
import {
  DEFAULT_QUALIFICATION_SYSTEM_PROMPT,
  qualifyLead,
  type QualificationResult,
} from "@/lib/ai/qualify";
import type { AgentToolExecutionRecord } from "@/lib/ai/chat-agent-types";
import type { LLMProvider } from "@/lib/ai/llm";
import { buildUnifiedContext, formatContextForPrompt } from "@/lib/ai/context";
import { generateFollowUp, DEFAULT_FOLLOW_UP_PROMPT } from "@/lib/ai/follow-up";
import { runFollowUpTemplateAgent } from "@/lib/ai/follow-up-template-agent";
import { resolveEmbeddingConfig } from "@/lib/ai/embeddings";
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
import { readKnowledgeBaseFile } from "@/lib/knowledge-storage";
import { createWhatsAppClient } from "@/lib/whatsapp";
import {
  isWithin24HourWindow,
  generateTemplateVariables,
  sendTemplateMessage,
  syncTemplateStatus,
} from "@/lib/whatsapp-templates";
import {
  buildOutboundAssistantOverrides,
  createVapiCall,
  provisionWorkspaceVapiAssistant,
} from "@/lib/vapi";
import { createCalendarClient } from "@/lib/calendar";
import type { CalendarProvider } from "@/lib/calendar";
import { createCrmClient } from "@/lib/crm";
import type { CrmLeadData, CrmProvider } from "@/lib/crm";
import {
  processTextDocument,
  processPDFDocument,
  processCSVDocument,
  processTXTDocument,
} from "@/lib/ai/rag";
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
  buildChannelSystemPromptLayers,
  composeChannelSystemPrompt,
} from "@/lib/ai/prompting";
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
  getWorkspaceVapiManagementMode,
} from "@/lib/workspace-profile";
import { validateSequenceDefinition } from "@/lib/sequences/validation";
import { createLogger } from "@/lib/logging";
import { redactSensitiveText } from "@/lib/redaction";
import { buildAgentDecision, type AgentDecision } from "@/lib/ai/agent-decision";
import { attributeFailure } from "@/lib/ai/trace-attribution";
import { composeAgentPrompt } from "@/lib/ai/compose-agent-prompt";

const logger = createLogger({ component: "pipeline" });
const WHATSAPP_TOOL_AGENT_MAX_ROUNDS = 2;
const WHATSAPP_REFERENCE_CONTEXT_MAX_CHARS = 2600;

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

export type SequenceNodeExecutionResult =
  | (Record<string, unknown> & {
      nodeType?: string;
      action?: string;
    })
  | void;

function getAppBaseUrl() {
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

// ─── HANDLE INCOMING WHATSAPP MESSAGE ─────────────────────────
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

  let traceStage = "load_workspace_config";
  try {
    traceStage = "stale_inbound_check";
    const staleInboundTurn = await detectStaleInboundTurn({
      conversationId,
      inboundExternalMessageId: data.inboundExternalMessageId,
    });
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
      });
      return {
        skipped: true,
        reason: "superseded_by_newer_inbound_message",
      };
    }

    traceStage = "load_workspace_config";
    const [aiConfig, waConfig, workspace] = await Promise.all([
      prisma.aIConfig.findUnique({ where: { workspaceId } }),
      prisma.whatsAppConfig.findUnique({ where: { workspaceId } }),
      prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { name: true, metadata: true },
      }),
    ]);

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
      await touchLeadAutomationState({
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
      });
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
      timer.success({ skipped: true, reason: "whatsapp_qualification_disabled" });
      return { skipped: true };
    }

    traceStage = "build_context";
    const shouldPrefetchKnowledge = shouldPrefetchKnowledgeForInboundMessage(
      messageContent
    );
    const shouldIncludeInteractionMemory =
      architecture.orchestration.useLeadMemory;
    const unifiedCtx = await buildUnifiedContext(
      workspaceId,
      leadId,
      messageContent,
      undefined,
      {
        enableKnowledgeSearch: shouldPrefetchKnowledge,
        includeInteractionMemory: shouldIncludeInteractionMemory,
        includeBusinessAssets: false,
      }
    );
    logger.info("handleIncomingMessage.unifiedContextBuilt", {
      workspaceId,
      leadId,
      chatHistoryCount: unifiedCtx.chatHistory.length,
      hasCallContext: Boolean(unifiedCtx.callContext),
      assetCount: unifiedCtx.businessAssets.length,
      hasInteractionMemory: Boolean(unifiedCtx.interactionMemoryContext),
      interactionMemoryIncluded: shouldIncludeInteractionMemory,
      knowledgePrefetchEnabled: shouldPrefetchKnowledge,
      knowledgeMatchCount: unifiedCtx.knowledgeMatches.length,
    });

    const businessProfile = getWorkspaceBusinessProfile(workspace.metadata);
    const tools = createWhatsAppChatAgentTools({
      workspaceId,
      leadId,
      conversationId,
      architecture,
      availableBusinessAssets: unifiedCtx.businessAssets,
    });
    logger.info("handleIncomingMessage.toolsPrepared", {
      workspaceId,
      leadId,
      conversationId,
      toolNames: tools.map((tool) => tool.name),
      businessAssetCount: unifiedCtx.businessAssets.length,
    });
    traceStage = "resolve_runtime";
    const runtimeAiConfig = await resolveChatConfig(workspaceId, aiConfig);
    const toolAgentConversationHistory = selectToolAgentConversationHistory(
      unifiedCtx.chatHistory
    );
    logger.info("handleIncomingMessage.conversationPrepared", {
      workspaceId,
      leadId,
      conversationId,
      originalMessageCount: unifiedCtx.chatHistory.length,
      selectedMessageCount: toolAgentConversationHistory.length,
      originalCharCount: sumConversationChars(unifiedCtx.chatHistory),
      selectedCharCount: sumConversationChars(toolAgentConversationHistory),
    });
    logger.info("handleIncomingMessage.chatRuntimeResolved", {
      workspaceId,
      leadId,
      conversationId,
      provider: runtimeAiConfig.provider,
      model: runtimeAiConfig.model,
    });

    // Use the unified prompt composer — produces all 8 named sections
    const composedPrompt = composeAgentPrompt({
      channel: "WHATSAPP_QUALIFICATION",
      basePrompt:
        aiConfig.chatSystemPrompt || DEFAULT_QUALIFICATION_SYSTEM_PROMPT,
      workspaceName: workspace.name,
      businessProfile,
      architecture,
      interactionMemory: unifiedCtx.interactionMemory,
      leadStatus: unifiedCtx.leadProfile.status,
      leadName: unifiedCtx.leadProfile.name,
      toolGuidance: buildWhatsAppChatAgentToolGuidance(tools),
    });
    const systemPrompt = composedPrompt.systemPrompt;
    const promptLayers = decoratePromptLayers(composedPrompt.promptLayers);
    const referenceContext = buildWhatsAppToolAgentReferenceContext(unifiedCtx);
    logger.info("handleIncomingMessage.promptBuilt", {
      workspaceId,
      leadId,
      conversationId,
      systemPromptLength: systemPrompt.length,
      referenceContextLength: referenceContext.length,
      chatHistoryCount: unifiedCtx.chatHistory.length,
      promptLayerCount: promptLayers.length,
    });

    if (traceId) {
      await recordAgentTurnTracePrepared({
        traceId,
        provider: runtimeAiConfig.provider,
        model: runtimeAiConfig.model,
        systemPrompt,
        promptLayers,
        conversationHistory: toolAgentConversationHistory,
        runtimeContext: buildTraceRuntimeContextSnapshot({
          unifiedCtx,
          conversationHistory: toolAgentConversationHistory,
        }),
        knowledgeMatches: unifiedCtx.knowledgeMatches.map((match) => ({
          title: match.title,
          label: match.label,
          similarity: match.similarity,
          guide: match.guide,
          content: compactPromptText(match.content, 900),
        })),
        availableTools: buildTraceToolCatalog(tools),
        diagnostics: {
          inboundMessageType: inboundMessageType || null,
          aiProcessingMode: aiProcessingMode || null,
          architectureKnowledgeBaseEnabled:
            architecture.orchestration.useKnowledgeBase,
        },
      });
    }

    let qualification: QualificationResult;
    let agentRun: Awaited<ReturnType<typeof runToolAgent<QualificationResult>>>;
    let usedTechnicalFallback = false;
    let usedDirectAiFallback = false;
    let usedFastPathReply = false;
    let usedDeterministicMemoryPath = false;
    let usedDeterministicAssetPath = false;
    let agentExecutionErrorMessage: string | null = null;
    let directFallbackErrorMessage: string | null = null;
    traceStage = "agent_execution";
    const deterministicMemoryTurn = await buildDeterministicMemoryRecallTurn({
      workspaceId,
      leadId,
      conversationId,
      messageContent,
      contactName: data.contactName,
    });
    const deterministicAssetTurn =
      deterministicMemoryTurn
        ? null
        : architecture.orchestration.useBusinessAssets &&
            architecture.whatsappQualification.allowAssetSelection
        ? await buildDeterministicAssetTurn({
            workspaceId,
            leadId,
            conversationId,
            messageContent,
            contactName: data.contactName,
            conversationHistory: toolAgentConversationHistory,
          })
        : null;
    const fastPathQualification = deterministicMemoryTurn || deterministicAssetTurn
      ? null
      : buildFastPathQualificationResult(
          messageContent,
          data.contactName,
          toolAgentConversationHistory
        );
    if (deterministicMemoryTurn) {
      usedDeterministicMemoryPath = true;
      qualification = deterministicMemoryTurn.qualification;
      agentRun = {
        provider: runtimeAiConfig.provider,
        model: runtimeAiConfig.model,
        finalText: qualification.suggestedResponse,
        finalPayload: qualification,
        executedTools: deterministicMemoryTurn.executedTools,
      };
      if (traceId) {
        await recordAgentTurnTraceToolProgress({
          traceId,
          executedTools: agentRun.executedTools,
        });
      }
      logger.info("handleIncomingMessage.deterministicMemoryPathUsed", {
        workspaceId,
        leadId,
        conversationId,
        lastActionKind:
          deterministicMemoryTurn.memory.lastAssistantAction?.kind || null,
        executedToolNames: agentRun.executedTools.map((tool) => tool.name),
      });
    } else if (deterministicAssetTurn) {
      usedDeterministicAssetPath = true;
      qualification = deterministicAssetTurn.qualification;
      agentRun = {
        provider: runtimeAiConfig.provider,
        model: runtimeAiConfig.model,
        finalText: qualification.suggestedResponse,
        finalPayload: qualification,
        executedTools: deterministicAssetTurn.executedTools,
      };
      if (traceId) {
        await recordAgentTurnTraceToolProgress({
          traceId,
          executedTools: agentRun.executedTools,
        });
      }
      logger.info("handleIncomingMessage.deterministicAssetPathUsed", {
        workspaceId,
        leadId,
        conversationId,
        assetId: qualification.assetId || null,
        executedToolNames: agentRun.executedTools.map((tool) => tool.name),
      });
    } else if (fastPathQualification) {
      usedFastPathReply = true;
      qualification = fastPathQualification;
      agentRun = {
        provider: runtimeAiConfig.provider,
        model: runtimeAiConfig.model,
        finalText: qualification.suggestedResponse,
        finalPayload: qualification,
        executedTools: [],
      };
      logger.info("handleIncomingMessage.fastPathReplyUsed", {
        workspaceId,
        leadId,
        conversationId,
        provider: runtimeAiConfig.provider,
        model: runtimeAiConfig.model,
        messageLength: messageContent.length,
      });
    } else {
      try {
        agentRun = await runToolAgent<QualificationResult>({
          provider: runtimeAiConfig.provider,
          apiKey: runtimeAiConfig.apiKey,
          model: runtimeAiConfig.model,
          systemPrompt,
          referenceContext,
          conversationHistory: toolAgentConversationHistory,
          tools,
          maxToolRounds: WHATSAPP_TOOL_AGENT_MAX_ROUNDS,
          maxOutputTokens: 650,
          temperature: 0.2,
          toolChoice: "required",
          parallelToolCalls: true,
          fallbackFinalizer: (plainText) =>
            buildFallbackQualificationResult(plainText),
          onToolExecuted: traceId
            ? async (_record, executedTools) => {
                await recordAgentTurnTraceToolProgress({
                  traceId,
                  executedTools,
                });
              }
            : undefined,
        });
        qualification = agentRun.finalPayload;
      } catch (error) {
        agentExecutionErrorMessage =
          error instanceof Error ? error.message : String(error);
        logger.error("handleIncomingMessage.agentExecutionFailed", error, {
          workspaceId,
          leadId,
          conversationId,
          provider: runtimeAiConfig.provider,
          model: runtimeAiConfig.model,
          toolNames: tools.map((tool) => tool.name),
        });
        const directAiFallback = await attemptDirectQualificationFallback({
          workspaceId,
          leadId,
          messageContent,
          runtimeAiConfig,
          qualificationPrompt: composedPrompt.systemPrompt,
          contactName: data.contactName,
        });
        if (directAiFallback.qualification) {
          qualification = directAiFallback.qualification;
          usedDirectAiFallback = true;
          logger.warn("handleIncomingMessage.directAiFallbackUsed", {
            workspaceId,
            leadId,
            conversationId,
            provider: runtimeAiConfig.provider,
            model: runtimeAiConfig.model,
          });
        } else {
          directFallbackErrorMessage = directAiFallback.errorMessage;
          if (
            isTransientAiRuntimeFailure(agentExecutionErrorMessage) ||
            isTransientAiRuntimeFailure(directFallbackErrorMessage)
          ) {
            throw new Error(
              `Transient AI runtime failure while processing WhatsApp turn. agent=${agentExecutionErrorMessage || "unknown"} fallback=${directFallbackErrorMessage || "unknown"}`
            );
          }
          usedTechnicalFallback = true;
          qualification = buildFailureFallbackQualificationResult(
            data.contactName,
            messageContent
          );
          logger.warn("handleIncomingMessage.agentFallbackReplyPrepared", {
            workspaceId,
            leadId,
            conversationId,
            provider: runtimeAiConfig.provider,
            model: runtimeAiConfig.model,
            agentExecutionErrorMessage,
            directFallbackErrorMessage,
          });
        }
        agentRun = {
          provider: runtimeAiConfig.provider,
          model: runtimeAiConfig.model,
          finalText: qualification.suggestedResponse,
          finalPayload: qualification,
          executedTools: [],
        };
      }
    }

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

    // Build the decision object — captures what the system brain decided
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
      const autoBookingRecord = await createAutomaticBookingToolRecord({
        workspaceId,
        leadId,
        contactName: data.contactName,
        latestUserMessage: messageContent,
        qualification,
      });
      agentRun.executedTools.push(autoBookingRecord);
      if (traceId) {
        await recordAgentTurnTraceToolProgress({
          traceId,
          executedTools: agentRun.executedTools,
        });
      }
      bookingResult = findToolResult(
        agentRun.executedTools,
        "bookCustomerAppointment"
      );
    }

    traceStage = "lead_update";
    const updateData: Record<string, any> = {
      score: qualification.score,
      metadata: qualification.extractedInfo,
    };

    if (qualification.extractedInfo.name) {
      updateData.name = qualification.extractedInfo.name;
    }
    if (qualification.extractedInfo.email) {
      updateData.email = qualification.extractedInfo.email;
    }
    if (qualification.extractedInfo.company) {
      updateData.company = qualification.extractedInfo.company;
    }

    if (bookingResult?.success) {
      updateData.status = "BOOKED";
    } else {
      switch (qualification.status) {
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

    await prisma.lead.update({ where: { id: leadId }, data: updateData });
    logger.info("handleIncomingMessage.leadUpdated", {
      workspaceId,
      leadId,
      updatedStatus: updateData.status || null,
      updatedFields: Object.keys(updateData),
      executedToolNames: agentRun.executedTools.map((tool) => tool.name),
    });

    if (updateData.status) {
      await recordLeadTimelineEvent({
        workspaceId,
        leadId,
        type: "LEAD_STATUS_UPDATED",
        source: "WHATSAPP_AI",
        summary: `Lead status updated to ${String(updateData.status).toLowerCase()} after inbound WhatsApp processing.`,
        conversationId,
        details: {
          score: qualification.score,
          nextAction: qualification.nextAction,
          extractedInfo: qualification.extractedInfo,
          executedToolNames: agentRun.executedTools.map((tool) => tool.name),
        },
      });
    }

    if (
      qualification.status === "QUALIFIED" &&
      architecture.whatsappQualification.allowCrmSyncOnQualified
    ) {
      logger.info("handleIncomingMessage.crmSyncQueued", {
        workspaceId,
        leadId,
        trigger: "qualified",
      });
      syncLeadToCrm({ workspaceId, leadId, trigger: "qualified" }).catch((e) =>
        logger.error("handleIncomingMessage.crmSyncFailed", e, {
          workspaceId,
          leadId,
          trigger: "qualified",
        })
      );
    }

    const leadFacingReply = buildLeadFacingReply({
      qualification,
      bookingResult,
      contactName: data.contactName,
      latestUserMessage: messageContent,
      knowledgeMatches: unifiedCtx.knowledgeMatches,
    });
    qualification = {
      ...qualification,
      suggestedResponse: leadFacingReply,
      assetId: isInternalJsonPayload(leadFacingReply) ? null : qualification.assetId,
    };

    traceStage = "whatsapp_reply_send";
    const waClient = createWhatsAppClient(
      waConfig.accessToken,
      waConfig.phoneNumberId
    );
    try {
      logger.info("handleIncomingMessage.replyAttempting", {
        workspaceId,
        leadId,
        conversationId,
        usingAssetReply:
          Boolean(qualification.assetId) &&
          architecture.whatsappQualification.allowAssetSelection,
        responseLength: qualification.suggestedResponse.length,
        assetId: qualification.assetId || null,
      });
      if (
        qualification.assetId &&
        architecture.whatsappQualification.allowAssetSelection
      ) {
        const assetCaption = readQualificationAssetCaption(qualification);
        await sendBusinessAssetMessage({
          workspaceId,
          leadId,
          conversationId,
          assetId: qualification.assetId,
          to: contactPhone,
          client: waClient,
          caption: assetCaption,
          sendMode: "chatbot_asset",
        });
        logger.info("handleIncomingMessage.assetReplySent", {
          workspaceId,
          leadId,
          conversationId,
          assetId: qualification.assetId,
          hasAssetCaption: Boolean(assetCaption),
          toolAgent: true,
        });

        const confirmationMsgId = await waClient.sendTextMessage(
          contactPhone,
          qualification.suggestedResponse
        );
        await prisma.message.create({
          data: {
            conversationId,
            role: "ASSISTANT",
            content: qualification.suggestedResponse,
            whatsappMsgId: confirmationMsgId,
            metadata: {
              source: "chatbot_asset_confirmation",
              assetId: qualification.assetId,
            },
          },
        });
        await createOutboundMessageRecord({
          workspaceId,
          leadId,
          conversationId,
          externalMessageId: confirmationMsgId,
          sendMode: "chatbot_asset_confirmation",
          content: qualification.suggestedResponse,
          variableData: {
            assetId: qualification.assetId,
            pairedMedia: true,
          },
        });
        logger.info("handleIncomingMessage.assetConfirmationTextSent", {
          workspaceId,
          leadId,
          conversationId,
          outboundMessageId: confirmationMsgId,
          assetId: qualification.assetId,
          responseLength: qualification.suggestedResponse.length,
          toolAgent: true,
        });
      } else {
        const msgId = await waClient.sendTextMessage(
          contactPhone,
          qualification.suggestedResponse
        );
        await prisma.message.create({
          data: {
            conversationId,
            role: "ASSISTANT",
            content: qualification.suggestedResponse,
            whatsappMsgId: msgId,
          },
        });
        await createOutboundMessageRecord({
          workspaceId,
          leadId,
          conversationId,
          externalMessageId: msgId,
          sendMode: "chatbot_free_text",
          content: qualification.suggestedResponse,
        });
        logger.info("handleIncomingMessage.textReplySent", {
          workspaceId,
          leadId,
          conversationId,
          outboundMessageId: msgId,
          responseLength: qualification.suggestedResponse.length,
          toolAgent: true,
        });
      }
    } catch (error) {
      logger.error("handleIncomingMessage.replySendFailed", error, {
        workspaceId,
        leadId,
        conversationId,
        assetId: qualification.assetId || null,
        phoneNumberId: waConfig.phoneNumberId,
      });
      throw new Error(
        `WhatsApp reply send failed: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }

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

    traceStage = "automation_state";
    let finalAutomationStatus: string;
    if (handoffResult?.success) {
      finalAutomationStatus = "HANDOFF_REQUIRED";
      await touchLeadAutomationState({
        workspaceId,
        leadId,
        status: finalAutomationStatus,
        patch: {
          lastOutboundAt: new Date(),
          handoffReason: handoffResult.handoffReason || "LOW_CONFIDENCE",
          lastAiDecision: qualification,
        },
      });
      logger.info("handleIncomingMessage.automationStateUpdated", {
        workspaceId,
        leadId,
        conversationId,
        automationStatus: finalAutomationStatus,
        reason: "handoff_tool",
      });
    } else if (bookingResult?.success) {
      finalAutomationStatus = "COMPLETED";
      await touchLeadAutomationState({
        workspaceId,
        leadId,
        status: finalAutomationStatus,
        patch: {
          lastOutboundAt: new Date(),
          lastAiDecision: qualification,
        },
      });
      logger.info("handleIncomingMessage.automationStateUpdated", {
        workspaceId,
        leadId,
        conversationId,
        automationStatus: finalAutomationStatus,
        reason: "booking_tool",
      });
    } else if (sequenceResult?.success) {
      finalAutomationStatus = "ACTIVE";
      await touchLeadAutomationState({
        workspaceId,
        leadId,
        status: finalAutomationStatus,
        patch: {
          lastOutboundAt: new Date(),
          activeSequenceId: sequenceResult.sequenceId || null,
          activeEnrollmentId: sequenceResult.enrollmentId || null,
          lastAiDecision: qualification,
        },
      });
      logger.info("handleIncomingMessage.automationStateUpdated", {
        workspaceId,
        leadId,
        conversationId,
        automationStatus: finalAutomationStatus,
        reason: "sequence_tool",
        sequenceId: sequenceResult.sequenceId || null,
        enrollmentId: sequenceResult.enrollmentId || null,
      });
    } else if (qualification.nextAction === "BOOK_CALL") {
      finalAutomationStatus = architecture.whatsappQualification.allowHumanHandoff
        ? "HANDOFF_REQUIRED"
        : "ACTIVE";
      await touchLeadAutomationState({
        workspaceId,
        leadId,
        status: finalAutomationStatus,
        patch: {
          lastOutboundAt: new Date(),
          handoffReason: architecture.whatsappQualification.allowHumanHandoff
            ? "HIGH_VALUE_LEAD"
            : null,
          lastAiDecision: qualification,
        },
      });
      logger.info("handleIncomingMessage.automationStateUpdated", {
        workspaceId,
        leadId,
        conversationId,
        automationStatus: finalAutomationStatus,
        reason: "booking_requested_without_tool",
      });
      logger.warn("handleIncomingMessage.bookingRequestedWithoutBookingTool", {
        workspaceId,
        leadId,
        conversationId,
        toolNames: agentRun.executedTools.map((tool) => tool.name),
      });
    } else {
      finalAutomationStatus = mapQualificationToAutomationStatus(qualification);
      await touchLeadAutomationState({
        workspaceId,
        leadId,
        status: finalAutomationStatus,
        patch: {
          lastOutboundAt: new Date(),
          lastAiDecision: qualification,
        },
      });
      logger.info("handleIncomingMessage.automationStateUpdated", {
        workspaceId,
        leadId,
        conversationId,
        automationStatus: finalAutomationStatus,
        reason: "qualification_mapping",
      });
    }

    if (usedTechnicalFallback) {
      await recordLeadTimelineEvent({
        workspaceId,
        leadId,
        type: "NOTE_ADDED",
        source: "WHATSAPP_AI",
        summary:
          "WhatsApp AI used a technical fallback reply because the agent or a required tool failed.",
        conversationId,
        details: {
          provider: runtimeAiConfig.provider,
          model: runtimeAiConfig.model,
          agentExecutionErrorMessage,
          directFallbackErrorMessage,
        },
      }).catch((error) => {
        logger.warn("handleIncomingMessage.technicalFallbackTimelineFailed", {
          workspaceId,
          leadId,
          conversationId,
          error,
        });
      });
    }
    if (usedDirectAiFallback) {
      await recordLeadTimelineEvent({
        workspaceId,
        leadId,
        type: "NOTE_ADDED",
        source: "WHATSAPP_AI",
        summary:
          "WhatsApp AI used a direct non-tool fallback because the tool-calling path failed.",
        conversationId,
        details: {
          provider: runtimeAiConfig.provider,
          model: runtimeAiConfig.model,
        },
      }).catch((error) => {
        logger.warn("handleIncomingMessage.directFallbackTimelineFailed", {
          workspaceId,
          leadId,
          conversationId,
          error,
        });
      });
    }

    traceStage = "memory_refresh";
    await refreshLeadMemory({
      workspaceId,
      leadId,
      mode: "light",
    }).catch((error) => {
      logger.warn("handleIncomingMessage.memoryRefreshFailedAfterReply", {
        workspaceId,
        leadId,
        conversationId,
        error,
      });
    });

    if (traceId) {
      await recordAgentTurnTraceSucceeded({
        traceId,
        executedTools: agentRun.executedTools,
        finalPayload: qualification as unknown as Record<string, unknown>,
        finalReplyText: qualification.suggestedResponse,
        usedDirectAiFallback,
        usedTechnicalFallback,
        diagnostics: {
          inboundMessageType: inboundMessageType || null,
          aiProcessingMode: aiProcessingMode || null,
          agentExecutionErrorMessage,
          directFallbackErrorMessage,
          usedFastPathReply,
          usedDeterministicMemoryPath,
          usedDeterministicAssetPath,
          finalAutomationStatus,
          executedToolNames: agentRun.executedTools.map((tool) => tool.name),
          knowledgeMatchCount: unifiedCtx.knowledgeMatches.length,
          decision: agentDecision,
        },
      }).catch((error) => {
        logger.warn("handleIncomingMessage.successTraceUpdateFailed", {
          workspaceId,
          leadId,
          conversationId,
          traceId,
          error,
        });
      });
    }

    timer.success({
      status: qualification.status,
      nextAction: qualification.nextAction,
      executedToolCount: agentRun.executedTools.length,
      usedFastPathReply,
      usedDeterministicMemoryPath,
      usedDeterministicAssetPath,
      usedDirectAiFallback,
      usedTechnicalFallback,
    });
    return { qualification, executedTools: agentRun.executedTools };
  } catch (error) {
    if (traceId) {
      await recordAgentTurnTraceFailed({
        traceId,
        errorStage: traceStage,
        error,
        diagnostics: {
          inboundMessageType: inboundMessageType || null,
          aiProcessingMode: aiProcessingMode || null,
          failureAttribution: attributeFailure(
            traceStage,
            error instanceof Error ? error.message : String(error)
          ),
        },
      }).catch(() => {});
    }
    timer.fail(error, { stage: traceStage });
    throw error;
  }
}

function buildWhatsAppToolAgentInstruction(input: {
  qualificationPrompt: string;
  toolGuidance: string;
  interactionMemory?: LeadInteractionMemory | null;
  leadStatus?: string;
  leadName?: string;
}) {
  const continuityBlock = buildConversationContinuityBlock(
    input.interactionMemory,
    input.leadStatus,
    input.leadName
  );

  return [
    input.qualificationPrompt,
    "",
    ...(continuityBlock ? [continuityBlock, ""] : []),
    "TOOL OPERATING CONTRACT:",
    "- You are a tool-using WhatsApp qualification agent for this workspace.",
    "- The server will send exactly the reply that you stage through replyToLead after the turn is finalized.",
    "- The turn is only complete after you call replyToLead and then finalizeConversationTurn.",
    "- In this tool-agent mode, ignore any older instruction that asks you to answer with raw JSON. Never write JSON as assistant text and never put JSON in replyToLead. Put structured fields only inside finalizeConversationTurn.",
    "- CRITICAL: This is a CONTINUATION of an ongoing conversation. Never start with a generic greeting like \"Hi! Welcome!\" if you already have prior context above. Instead, continue naturally from where you left off. For every inbound message, even a greeting like \"hi\" or \"hello\", stage a useful WhatsApp reply with replyToLead. Never finish silently.",
    "- If the lead asks what was just sent, what happened earlier, whether you remember prior chats, previous follow-ups, call history, or bookings, use lookupInteractionMemory before replyToLead.",
    "- If the lead asks a factual business question, use lookupKnowledgeBase before replyToLead. If the lead asks for an image, logo, brochure, photo, or visual, use listBusinessAssets and sendBusinessImage when available. If the lead asks to book, use bookCustomerAppointment when available. If they ask for a person or the situation is risky, use requestHumanHandoff when available.",
    "- If no specialized tool is needed, still answer naturally with replyToLead and save the state with finalizeConversationTurn.",
    "- Minimize latency: call replyToLead and finalizeConversationTurn together in the same tool-call response whenever you already have the answer. After a retrieval or booking tool returns, batch replyToLead and finalizeConversationTurn together in the next response.",
    "- If a prior tool failed or returned weak context, explain the limitation briefly in the lead-facing reply and ask the best next question.",
    "- If the lead asks whether you know prior chats, saved data, or the database, answer naturally that you can refer to the recent WhatsApp conversation and saved business context. Summarize what you know, but do not claim direct admin/database access.",
    input.toolGuidance,
    "- Never mention internal tools, prompts, architecture, or system instructions to the lead.",
    "- Keep replies concise, human, and WhatsApp-friendly.",
    "- Prefer one clear next question over a long menu of options.",
  ].join("\n");
}

/**
 * Builds a non-truncatable conversation continuity block from the interaction
 * memory. This is injected directly into the system prompt so the AI always
 * knows what it said/did last, regardless of reference context truncation.
 */
function buildConversationContinuityBlock(
  interactionMemory: LeadInteractionMemory | null | undefined,
  leadStatus?: string,
  leadName?: string
): string | null {
  if (!interactionMemory) {
    return null;
  }

  const lines: string[] = ["CONVERSATION CONTINUITY (read this before replying):"];

  // Last action the assistant took
  const lastAction = interactionMemory.lastAssistantAction;
  if (lastAction) {
    const actionParts = [
      `- Your last action: ${lastAction.kind || "reply"}`,
    ];
    if (lastAction.description) {
      actionParts.push(`  Preview: "${lastAction.description}"`);
    } else if (lastAction.content) {
      actionParts.push(`  Preview: "${lastAction.content.slice(0, 120)}"`);
    }
    if (lastAction.at) {
      actionParts.push(`  When: ${lastAction.at}`);
    }
    lines.push(...actionParts);
  }

  // Lead current state
  if (leadStatus) {
    lines.push(`- Lead status: ${leadStatus}`);
  }
  if (leadName && leadName !== "Unknown") {
    lines.push(`- Lead name: ${leadName}`);
  }

  // Durable memory summary
  const durable = interactionMemory.durableMemory;
  if (durable?.summary) {
    lines.push(`- Conversation summary: ${durable.summary}`);
  }
  if (durable?.latestUserIntent) {
    lines.push(`- Latest user intent: ${durable.latestUserIntent}`);
  }
  if (durable?.relationshipStage) {
    lines.push(`- Relationship stage: ${durable.relationshipStage}`);
  }
  if (durable?.nextBestAction) {
    lines.push(`- Suggested next step: ${durable.nextBestAction}`);
  }

  // Totals for awareness
  const totals = interactionMemory.totals;
  if (totals) {
    const countParts: string[] = [];
    if (totals.messageCount > 0) countParts.push(`${totals.messageCount} messages`);
    if (totals.callCount > 0) countParts.push(`${totals.callCount} calls`);
    if (totals.bookingCount > 0) countParts.push(`${totals.bookingCount} bookings`);
    if (countParts.length > 0) {
      lines.push(`- Interaction history: ${countParts.join(", ")}`);
    }
  }

  if (lines.length <= 1) {
    return null;
  }

  lines.push(
    "- RULE: Continue the conversation naturally from this context. Do NOT re-introduce yourself or repeat your greeting if you have already been talking with this lead."
  );

  return lines.join("\n");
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
  const LEAD_PROFILE_RESERVED_CHARS = 300;

  // High priority: Lead profile (always included, never truncated)
  const leadProfileSection = `LEAD PROFILE:\n- Name: ${ctx.leadProfile.name}\n- Company: ${ctx.leadProfile.company}\n- Score: ${ctx.leadProfile.score}/100\n- Status: ${ctx.leadProfile.status}${ctx.leadProfile.tags.length > 0 ? `\n- Tags: ${ctx.leadProfile.tags.join(", ")}` : ""}`;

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
    /\b(remember|memory|past conversation|previous conversation|older conversation|old conversation|past chats?|previous chats?|earlier chats?|chat history|what did we discuss|what we discussed|before this|earlier)\b/i.test(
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
  if (
    !message ||
    message.length > 80 ||
    hasActionableWhatsAppIntent(message) ||
    isContextualShortReply(message, conversationHistory)
  ) {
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
        "Fast path used for a simple greeting with no business-specific request.",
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
        "Fast path used for a simple acknowledgement with no new business-specific request.",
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
        "Fast path used for a very short non-actionable WhatsApp message.",
      extractedInfo: {},
      nextAction: "ASK_MORE",
      suggestedResponse: `${greeting}, I am here to help. Are you exploring a property to buy, rent/lease, or manage?`,
      assetId: null,
    };
  }

  return null;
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
    suggestedResponse: `Thanks for your message${firstName}.${topicHint} I hit a temporary issue while processing it, but I’ve received it and will follow up with the right details shortly.`,
    assetId: null,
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
      undefined,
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
      "- Put the lead-facing WhatsApp answer in suggestedResponse.",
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
  const recentHistory = history.slice(-8);
  const totalChars = sumConversationChars(recentHistory);

  if (totalChars <= 2600) {
    return recentHistory;
  }

  const trimmedByChars: typeof recentHistory = [];
  let selectedChars = 0;
  for (const message of [...recentHistory].reverse()) {
    const nextLength = selectedChars + message.content.length;
    if (trimmedByChars.length >= 6 || nextLength > 1800) {
      continue;
    }
    trimmedByChars.unshift(message);
    selectedChars = nextLength;
  }

  return trimmedByChars.length > 0 ? trimmedByChars : recentHistory.slice(-4);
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
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  if (!candidate.startsWith("{")) {
    return null;
  }

  try {
    const parsed = JSON.parse(candidate) as Record<string, unknown>;
    const hasQualificationShape =
      "score" in parsed ||
      "status" in parsed ||
      "reasoning" in parsed ||
      "extractedInfo" in parsed ||
      "nextAction" in parsed ||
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
      suggestedResponse:
        typeof parsed.suggestedResponse === "string"
          ? parsed.suggestedResponse.trim()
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

function buildReplyForParsedQualification(
  parsed: QualificationResult | null
) {
  if (!parsed) {
    return "";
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

function formatBookingReply(
  bookingResult: Record<string, any>,
  contactName?: string
) {
  const firstName =
    typeof contactName === "string" && contactName.trim()
      ? ` ${contactName.trim().split(/\s+/)[0]}`
      : "";
  const booking =
    bookingResult.booking && typeof bookingResult.booking === "object"
      ? (bookingResult.booking as Record<string, any>)
      : null;
  const startTime = booking?.startTime ? new Date(booking.startTime) : null;
  const when =
    startTime && !Number.isNaN(startTime.getTime())
      ? ` for ${startTime.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
        })} at ${startTime.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        })}`
      : "";

  return `Done${firstName} - your call is booked${when}. Our team will get in touch with the details shortly.`;
}

function isInternalJsonPayload(value: string) {
  if (parseQualificationJsonFromText(value)) {
    return true;
  }

  return (
    value.trim().startsWith("{") &&
    /"?\b(score|status|reasoning|extractedInfo|nextAction|suggestedResponse)\b"?\s*:/i.test(
      value
    )
  );
}

function inferPreferredTimeWindow(text: string) {
  if (/\bmorning\b|9\s*(?:-|to)\s*12/i.test(text)) {
    return "morning";
  }
  if (/\bafternoon\b|1\s*(?:-|to)\s*4/i.test(text)) {
    return "afternoon";
  }
  if (/\bevening\b|6\s*(?:-|to)\s*8/i.test(text)) {
    return "evening";
  }

  return "anytime";
}

function extractPreferredDate(text: string) {
  const isoMatch = text.match(/\b(20\d{2}-[01]\d-[0-3]\d)\b/);
  return isoMatch?.[1] || "";
}

function extractPreferredTime(text: string) {
  const match = text.match(
    /\b([01]?\d|2[0-3])(?:[:.,\s]([0-5]\d))?\s*(am|pm)?\b/i
  );
  if (!match) {
    return "";
  }

  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const meridian = match[3]?.toLowerCase();
  if (meridian === "pm" && hour < 12) {
    hour += 12;
  }
  if (meridian === "am" && hour === 12) {
    hour = 0;
  }

  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return "";
  }

  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export async function bookLeadUsingCalendar(input: {
  workspaceId: string;
  leadId: string;
  attendeeName?: string;
  attendeeEmail?: string;
  preferredDate?: string;
  preferredTimeWindow?: string;
  preferredTime?: string;
  notes?: string;
  title?: string;
  source: "WHATSAPP" | "VAPI" | "MANUAL";
}) {
  const timer = logger.startTimer("bookLeadUsingCalendar", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    source: input.source,
    preferredDate: input.preferredDate || null,
    preferredTimeWindow: input.preferredTimeWindow || null,
    preferredTime: input.preferredTime || null,
  });
  const [lead, calConfig, existingBooking] = await Promise.all([
    prisma.lead.findUnique({ where: { id: input.leadId } }),
    prisma.calendarConfig.findFirst({
      where: { workspaceId: input.workspaceId, isActive: true },
    }),
    prisma.booking.findFirst({
      where: {
        leadId: input.leadId,
        startTime: { gte: new Date() },
        status: "CONFIRMED",
      },
      orderBy: { startTime: "asc" },
    }),
  ]);

  if (existingBooking) {
    timer.success({
      success: true,
      alreadyBooked: true,
      bookingId: existingBooking.id,
    });
    return {
      success: true,
      booking: existingBooking,
      alreadyBooked: true,
    };
  }

  if (!lead) {
    timer.success({
      success: false,
      reason: "lead_not_found",
    });
    return {
      success: false,
      reason: "Lead not found",
    };
  }

  const slot = calConfig
    ? await findBestBookingSlot(
        createCalendarClient(
          calConfig.provider as CalendarProvider,
          calConfig.accessToken,
          calConfig.refreshToken,
          calConfig.calendarId || undefined
        ),
        {
          preferredDate: input.preferredDate,
          preferredTimeWindow: input.preferredTimeWindow,
          preferredTime: input.preferredTime,
        }
      )
    : findLocalFallbackBookingSlot({
        preferredDate: input.preferredDate,
        preferredTimeWindow: input.preferredTimeWindow,
        preferredTime: input.preferredTime,
      });

  if (!slot) {
    timer.success({
      success: false,
      reason: "no_slots_available",
    });
    return {
      success: false,
      reason: "No suitable slots were available in the next 7 days",
    };
  }

  const title = input.title || `Call with ${input.attendeeName || lead.name || lead.whatsappName || "Lead"}`;
  const descriptionLines = [
    `Lead: ${lead.name || lead.whatsappName || "Unknown"}`,
    `Phone: ${lead.whatsappPhone}`,
    lead.company ? `Company: ${lead.company}` : "",
    input.notes ? `Notes: ${input.notes}` : "",
  ].filter(Boolean);

  const bookingResult = calConfig
    ? await createCalendarClient(
        calConfig.provider as CalendarProvider,
        calConfig.accessToken,
        calConfig.refreshToken,
        calConfig.calendarId || undefined
      ).createBooking({
        title,
        description: descriptionLines.join("\n"),
        startTime: slot.start,
        endTime: slot.end,
        attendeeEmail: input.attendeeEmail || lead.email || undefined,
        attendeeName:
          input.attendeeName || lead.name || lead.whatsappName || undefined,
      })
    : null;

  const booking = await prisma.booking.create({
    data: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      calendarEventId: bookingResult?.eventId || null,
      title,
      startTime: slot.start,
      endTime: slot.end,
      meetingLink: bookingResult?.meetingLink || bookingResult?.htmlLink || null,
      notes: input.notes || null,
      source: input.source,
      metadata: {
        preferredDate: input.preferredDate || null,
        preferredTimeWindow: input.preferredTimeWindow || null,
        preferredTime: input.preferredTime || null,
        calendarConfigured: Boolean(calConfig),
        calendarProvider: calConfig?.provider || "LOCAL",
      },
    },
  });

  await prisma.lead.update({
    where: { id: input.leadId },
    data: { status: "BOOKED" },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "BOOKING_CREATED",
    source: input.source,
    summary: `Booking created for ${slot.start.toISOString()} via ${input.source.toLowerCase()}.`,
    bookingId: booking.id,
    occurredAt: booking.createdAt,
    details: {
      bookingId: booking.id,
      startTime: booking.startTime.toISOString(),
      endTime: booking.endTime.toISOString(),
      meetingLink: booking.meetingLink,
      source: input.source,
      attendeeEmail: input.attendeeEmail || lead.email || null,
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "LEAD_STATUS_UPDATED",
    source: input.source,
    summary: "Lead status updated to booked after successful booking creation.",
    bookingId: booking.id,
    occurredAt: booking.createdAt,
    details: {
      status: "BOOKED",
      bookingId: booking.id,
    },
  });

  await prisma.sequenceEnrollment.updateMany({
    where: {
      leadId: input.leadId,
      status: "ACTIVE",
    },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
    },
  });

  syncLeadToCrm({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    trigger: "booked",
  }).catch((error) =>
    logger.error("bookLeadUsingCalendar.crmSyncFailed", error, {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      trigger: "booked",
    })
  );

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "full",
  });

  timer.success({
    success: true,
    alreadyBooked: false,
    bookingId: booking.id,
    startTime: booking.startTime,
  });
  return {
    success: true,
    booking,
    alreadyBooked: false,
  };
}

async function findBestBookingSlot(
  calClient: ReturnType<typeof createCalendarClient>,
  options: {
    preferredDate?: string;
    preferredTimeWindow?: string;
    preferredTime?: string;
  }
) {
  const requestedDate = parsePreferredDate(options.preferredDate);
  const requestedTime = parsePreferredTime(options.preferredTime);

  for (let offset = 0; offset < 7; offset += 1) {
    const day = requestedDate ? new Date(requestedDate) : new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() + offset);

    const slots = await calClient.getAvailableSlots(day, 30);
    const matchingSlot =
      (requestedTime
        ? slots.find((slot) => matchesPreferredTime(slot.start, requestedTime))
        : null) ||
      slots.find((slot) =>
        matchesTimeWindow(slot.start, options.preferredTimeWindow)
      );

    if (matchingSlot) {
      return matchingSlot;
    }

    if (requestedDate) {
      break;
    }
  }

  return null;
}

function findLocalFallbackBookingSlot(options: {
  preferredDate?: string;
  preferredTimeWindow?: string;
  preferredTime?: string;
}) {
  const requestedDate = parsePreferredDate(options.preferredDate);
  const requestedTime = parsePreferredTime(options.preferredTime);
  const day = requestedDate || new Date();
  day.setSeconds(0, 0);

  if (requestedTime) {
    day.setHours(requestedTime.hour, requestedTime.minute, 0, 0);
    if (day.getTime() <= Date.now()) {
      day.setDate(day.getDate() + 1);
    }
    return {
      start: new Date(day),
      end: new Date(day.getTime() + 30 * 60 * 1000),
    };
  }

  const hour =
    options.preferredTimeWindow === "afternoon"
      ? 14
      : options.preferredTimeWindow === "evening"
        ? 18
        : 10;
  day.setHours(hour, 0, 0, 0);
  if (day.getTime() <= Date.now()) {
    day.setDate(day.getDate() + 1);
  }

  return {
    start: new Date(day),
    end: new Date(day.getTime() + 30 * 60 * 1000),
  };
}

function parsePreferredDate(preferredDate?: string) {
  if (!preferredDate?.trim()) {
    return null;
  }

  const parsed = new Date(preferredDate);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function parsePreferredTime(preferredTime?: string) {
  if (!preferredTime?.trim()) {
    return null;
  }

  const match = preferredTime
    .trim()
    .match(/\b([01]?\d|2[0-3])(?:[:.,\s]?([0-5]\d))?\s*(am|pm)?\b/i);
  if (!match) {
    return null;
  }

  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const meridian = match[3]?.toLowerCase();
  if (meridian === "pm" && hour < 12) {
    hour += 12;
  }
  if (meridian === "am" && hour === 12) {
    hour = 0;
  }

  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return null;
  }

  return { hour, minute };
}

function matchesPreferredTime(
  date: Date,
  preferredTime: { hour: number; minute: number }
) {
  return (
    date.getHours() === preferredTime.hour &&
    date.getMinutes() === preferredTime.minute
  );
}

function matchesTimeWindow(date: Date, preferredTimeWindow?: string) {
  if (!preferredTimeWindow || preferredTimeWindow === "anytime") {
    return true;
  }

  const hour = date.getHours();

  switch (preferredTimeWindow) {
    case "morning":
      return hour >= 9 && hour < 12;
    case "afternoon":
      return hour >= 12 && hour < 17;
    case "evening":
      return hour >= 17 && hour < 21;
    default:
      return true;
  }
}

function formatBookingConfirmation(startTime: Date, meetingLink?: string | null) {
  return `Great! I've booked a call for you on ${startTime.toLocaleDateString()} at ${startTime.toLocaleTimeString()}.${meetingLink ? ` Meeting link: ${meetingLink}` : ""}`;
}

// ─── ENROLL IN DEFAULT FOLLOW-UP SEQUENCE ─────────────────────
export async function enrollInDefaultSequence(workspaceId: string, leadId: string) {
  const timer = logger.startTimer("enrollInDefaultSequence", {
    workspaceId,
    leadId,
  });
  const defaultSequence = await prisma.sequence.findFirst({
    where: { workspaceId, isDefault: true, isActive: true },
  });
  if (!defaultSequence) {
    timer.success({ enrolled: false, reason: "no_default_sequence" });
    return null;
  }

  const existing = await prisma.sequenceEnrollment.findFirst({
    where: { leadId, sequenceId: defaultSequence.id, status: "ACTIVE" },
  });
  if (existing) {
    timer.success({
      enrolled: true,
      reusedEnrollment: true,
      sequenceId: defaultSequence.id,
      enrollmentId: existing.id,
    });
    return { sequenceId: defaultSequence.id, enrollmentId: existing.id };
  }

  const enrollment = await prisma.sequenceEnrollment.create({
    data: {
      sequenceId: defaultSequence.id,
      leadId,
      status: "ACTIVE",
    },
  });

  // Start the sequence immediately and wait for the first execution path.
  try {
    await startSequence({
      workspaceId,
      sequenceId: defaultSequence.id,
      enrollmentId: enrollment.id,
    });
  } catch (error) {
    logger.error("enrollInDefaultSequence.startFailed", error, {
      workspaceId,
      leadId,
      sequenceId: defaultSequence.id,
      enrollmentId: enrollment.id,
    });
  }

  timer.success({
    enrolled: true,
    reusedEnrollment: false,
    sequenceId: defaultSequence.id,
    enrollmentId: enrollment.id,
  });
  return { sequenceId: defaultSequence.id, enrollmentId: enrollment.id };
}

// ─── SEQUENCE STARTER ─────────────────────────────────────────
export async function startSequence(data: {
  workspaceId: string;
  sequenceId: string;
  enrollmentId: string;
}): Promise<SequenceNodeExecutionResult> {
  const { workspaceId, sequenceId, enrollmentId } = data;
  const timer = logger.startTimer("startSequence", {
    workspaceId,
    sequenceId,
    enrollmentId,
  });

  const startNode = await prisma.sequenceNode.findFirst({
    where: { sequenceId, type: "TRIGGER" },
  });
  if (!startNode) {
    const error = new Error("Sequence has no trigger node");
    timer.fail(error);
    throw error;
  }

  const sequence = await prisma.sequence.findUnique({ where: { id: sequenceId } });
  const validation = validateSequenceDefinition({
    flowData: sequence?.flowData as { nodes?: unknown; edges?: unknown },
  });
  if (!validation.isValid) {
    const error = new Error(
      `Sequence is not activation-ready: ${validation.errors
        .slice(0, 3)
        .map((issue) => issue.message)
        .join(" ")}`
    );
    timer.fail(error, {
      validationErrors: validation.errors.map((issue) => issue.message),
    });
    throw error;
  }

  const flowData = sequence!.flowData as any;
  const edges = flowData.edges || [];
  const firstEdge = edges.find((e: any) => e.source === startNode.nodeId);

  if (!firstEdge?.target) {
    const error = new Error("Trigger node is missing its first connected step.");
    timer.fail(error);
    throw error;
  }

  const result = await executeSequenceNode({
    workspaceId,
    enrollmentId,
    nodeId: firstEdge.target,
  });
  timer.success({
    startNodeId: startNode.nodeId,
    nextNodeId: firstEdge.target,
  });
  return result;
}

// ─── SEQUENCE NODE EXECUTOR ──────────────────────────────────
export async function executeSequenceNode(data: {
  workspaceId: string;
  enrollmentId: string;
  nodeId: string;
}): Promise<SequenceNodeExecutionResult> {
  const { workspaceId, enrollmentId, nodeId } = data;
  const timer = logger.startTimer("executeSequenceNode", {
    workspaceId,
    enrollmentId,
    nodeId,
  });

  const enrollment = await prisma.sequenceEnrollment.findUnique({
    where: { id: enrollmentId },
    include: { lead: true },
  });
  if (!enrollment || enrollment.status !== "ACTIVE") {
    timer.success({
      skipped: true,
      reason: !enrollment ? "missing_enrollment" : "inactive_enrollment",
    });
    return;
  }

  const node = await prisma.sequenceNode.findFirst({
    where: { sequenceId: enrollment.sequenceId, nodeId },
  });
  if (!node) {
    const error = new Error("Node not found");
    timer.fail(error, { sequenceId: enrollment.sequenceId });
    throw error;
  }

  const sequence = await prisma.sequence.findUnique({
    where: { id: enrollment.sequenceId },
  });

  // Update current node position
  await prisma.sequenceEnrollment.update({
    where: { id: enrollmentId },
    data: { currentNodeId: nodeId },
  });
  const lead = enrollment.lead;
  await touchLeadAutomationState({
    workspaceId,
    leadId: lead.id,
    status: node.type === "AI_CALL" ? "WAITING_FOR_CALL_RESULT" : "ACTIVE",
    patch: {
      activeSequenceId: enrollment.sequenceId,
      activeEnrollmentId: enrollmentId,
      currentStepKey: nodeId,
    },
  });

  const config = (node.config || {}) as Record<string, any>;
  const flowData = sequence!.flowData as any;
  let shouldAdvance = false;
  logger.info("executeSequenceNode.loaded", {
    workspaceId,
    enrollmentId,
    leadId: lead.id,
    sequenceId: enrollment.sequenceId,
    nodeId,
    nodeType: node.type,
    leadStatus: lead.status,
    configKeys: Object.keys(config),
  });

  // Skip follow-up nodes if lead is already qualified/booked/converted
  const skipStatuses = ["QUALIFIED", "BOOKED", "CONVERTED"];
  if (skipStatuses.includes(lead.status) && ["SEND_MESSAGE", "SCHEDULED_MESSAGE", "WAIT"].includes(node.type)) {
    // Complete the enrollment — no need to follow up with qualified leads
    await prisma.sequenceEnrollment.update({
      where: { id: enrollmentId },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        metadata: {
          ...(enrollment.metadata as any || {}),
          skipReason: `lead_already_${lead.status.toLowerCase()}`,
        },
      },
    });
    timer.success({
      skipped: true,
      reason: `lead_already_${lead.status.toLowerCase()}`,
      nodeType: node.type,
    });
    return;
  }

  const markSequenceFailure = async (
    reason: string,
    handoffReason: "LOW_CONFIDENCE" | "TEMPLATE_NOT_APPROVED" | null = "LOW_CONFIDENCE"
  ) => {
    logger.warn("executeSequenceNode.markSequenceFailure", {
      workspaceId,
      enrollmentId,
      leadId: lead.id,
      nodeId,
      nodeType: node.type,
      reason,
      handoffReason,
    });
    await prisma.sequenceEnrollment.update({
      where: { id: enrollmentId },
      data: {
        metadata: {
          ...(enrollment.metadata as any || {}),
          lastError: reason,
          lastErrorAt: new Date().toISOString(),
          failedNodeId: nodeId,
        },
      },
    });

    await touchLeadAutomationState({
      workspaceId,
      leadId: lead.id,
      status: handoffReason ? "HANDOFF_REQUIRED" : "ACTIVE",
      patch: {
        handoffReason,
        replyRequired: false,
      },
    });
  };

  switch (node.type) {
    case "WAIT": {
      // Schedule the next node execution after the wait period
      const waitDays = config.days || 0;
      const waitHours = config.hours || 0;
      const waitMinutes = config.minutes || 0;
      const totalMs = (waitDays * 86400000) + (waitHours * 3600000) + (waitMinutes * 60000);
      const executeAt = new Date(Date.now() + (totalMs || 3600000)); // default 1h if all zero
      logger.info("executeSequenceNode.waitScheduling", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        waitDays,
        waitHours,
        waitMinutes,
        totalMs,
        executeAt,
      });

      // Store scheduled execution in enrollment metadata
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          metadata: {
            scheduledNodeId: null as any, // will be set below
            executeAt: executeAt.toISOString(),
            waitNodeId: nodeId,
          },
        },
      });

      // Find next node after wait
      const edges = flowData.edges || [];
      const nextEdge = edges.find((e: any) => e.source === nodeId);
      if (!nextEdge?.target) {
        await markSequenceFailure(
          "This wait step is missing its next connected node.",
          "LOW_CONFIDENCE"
        );
        return;
      }

      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          metadata: {
            scheduledNodeId: nextEdge.target,
            executeAt: executeAt.toISOString(),
            waitNodeId: nodeId,
          },
        },
      });
      // The sequence-processor cron API route will pick this up
      timer.success({
        nodeType: node.type,
        scheduledFor: executeAt,
        nextNodeId: nextEdge.target,
      });
      return;
    }

    case "SEND_MESSAGE": {
      const waConfig = await prisma.whatsAppConfig.findUnique({
        where: { workspaceId },
      });
      if (!waConfig) {
        await markSequenceFailure(
          "WhatsApp is not configured for this workspace, so this sequence cannot send messages.",
          "LOW_CONFIDENCE"
        );
        return;
      }

      const client = createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);
      const aiConfig = await prisma.aIConfig.findUnique({ where: { workspaceId } });
      const workspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { name: true, metadata: true },
      });
      const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
      const runtimeAiConfig = aiConfig
        ? await resolveChatConfig(workspaceId, aiConfig).catch(() => null)
        : null;
      logger.info("executeSequenceNode.sendMessageContext", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        hasWhatsAppConfig: Boolean(waConfig),
        runtimeAiAvailable: Boolean(runtimeAiConfig?.apiKey),
        runtimeAiProvider: runtimeAiConfig?.provider || null,
        runtimeAiModel: runtimeAiConfig?.model || null,
        followUpEnabled: architecture.whatsappFollowUp.enabled,
        hasTemplateId: Boolean(config.templateId),
      });

      if (!architecture.whatsappFollowUp.enabled) {
        await markSequenceFailure(
          "WhatsApp follow-up is disabled in the current workspace settings.",
          architecture.whatsappFollowUp.allowHumanHandoff
            ? "LOW_CONFIDENCE"
            : null
        );
        return;
      }

      // Check 24-hour window
      const within24h = await isWithin24HourWindow(workspaceId, lead.id);
      logger.info("executeSequenceNode.whatsAppWindowEvaluated", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        within24h,
        allowTemplateSendOutside24h:
          architecture.whatsappFollowUp.allowTemplateSendOutside24h,
      });
      if (
        !within24h &&
        !architecture.whatsappFollowUp.allowTemplateSendOutside24h
      ) {
        await markSequenceFailure(
          "This step needs an approved WhatsApp template because the lead is outside the 24-hour window.",
          architecture.whatsappFollowUp.allowHumanHandoff
            ? "TEMPLATE_NOT_APPROVED"
            : null
        );
        return;
      }

      let effectiveTemplateId =
        typeof config.templateId === "string" && config.templateId.trim()
          ? config.templateId.trim()
          : null;
      const enrollmentMeta = (enrollment.metadata || {}) as Record<string, any>;
      const pendingTemplateId =
        typeof enrollmentMeta.pendingFollowUpTemplateId === "string"
          ? enrollmentMeta.pendingFollowUpTemplateId
          : null;

      if (!effectiveTemplateId && pendingTemplateId && !within24h) {
        const syncResult = await syncTemplateStatus(pendingTemplateId).catch(
          (error) => {
            logger.warn("executeSequenceNode.pendingTemplateSyncFailed", {
              workspaceId,
              enrollmentId,
              leadId: lead.id,
              nodeId,
              pendingTemplateId,
              error: error instanceof Error ? error.message : String(error),
            });
            return null;
          }
        );
        const pendingTemplate = await prisma.whatsAppTemplate.findFirst({
          where: { id: pendingTemplateId, workspaceId },
          select: { id: true, status: true, rejectionReason: true },
        });

        if (pendingTemplate?.status === "APPROVED") {
          effectiveTemplateId = pendingTemplate.id;
        } else if (pendingTemplate?.status === "PENDING") {
          const executeAt = new Date(Date.now() + 10 * 60 * 1000);
          await prisma.sequenceEnrollment.update({
            where: { id: enrollmentId },
            data: {
              metadata: {
                ...enrollmentMeta,
                scheduledNodeId: nodeId,
                executeAt: executeAt.toISOString(),
                pendingFollowUpTemplateId: pendingTemplateId,
                pendingFollowUpTemplateStatus: pendingTemplate.status,
                pendingFollowUpTemplateLastSync: new Date().toISOString(),
              },
            },
          });
          timer.success({
            nodeType: node.type,
            action: "waiting_for_template_approval",
            pendingTemplateId,
            syncStatus: syncResult?.status || pendingTemplate.status,
            retryAt: executeAt,
          });
          return;
        } else if (
          pendingTemplate?.status === "REJECTED" &&
          Number(enrollmentMeta.pendingFollowUpTemplateAttemptCount || 0) >= 2
        ) {
          await markSequenceFailure(
            pendingTemplate.rejectionReason ||
              "Meta rejected the generated follow-up template after the allowed retry attempts.",
            architecture.whatsappFollowUp.allowHumanHandoff
              ? "TEMPLATE_NOT_APPROVED"
              : null
          );
          return;
        }
      }

      if (
        !effectiveTemplateId &&
        !within24h &&
        architecture.orchestration.requireApprovedTemplateOutside24h &&
        runtimeAiConfig?.apiKey
      ) {
        const allNodes = await prisma.sequenceNode.findMany({
          where: { sequenceId: enrollment.sequenceId },
        });
        const sendNodes = allNodes.filter((n) => n.type === "SEND_MESSAGE");
        const currentIndex = sendNodes.findIndex((n) => n.nodeId === nodeId);
        const lastMsg = await prisma.message.findFirst({
          where: {
            conversation: { leadId: lead.id, workspaceId },
            role: "ASSISTANT",
          },
          orderBy: { createdAt: "desc" },
        });
        const daysSinceLastContact = lastMsg
          ? Math.floor((Date.now() - lastMsg.createdAt.getTime()) / 86400000)
          : 0;
        const unifiedCtx = await buildUnifiedContext(workspaceId, lead.id);
        const conversation = await prisma.conversation.findFirst({
          where: { leadId: lead.id, workspaceId },
          orderBy: { updatedAt: "desc" },
          select: { id: true },
        });
        const baseFollowUpPrompt = workspace
          ? composeChannelSystemPrompt({
              channel: "WHATSAPP_FOLLOW_UP",
              basePrompt: aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT,
              workspaceName: workspace.name,
              businessProfile: getWorkspaceBusinessProfile(workspace.metadata),
              agentArchitecture: architecture,
            })
          : aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT;

        const plan = await runFollowUpTemplateAgent({
          workspaceId,
          leadId: lead.id,
          conversationId: conversation?.id || null,
          provider: runtimeAiConfig.provider as LLMProvider,
          apiKey: runtimeAiConfig.apiKey,
          model: runtimeAiConfig.model,
          unifiedContext: unifiedCtx,
          baseFollowUpPrompt,
          sequenceContext: {
            step: Math.max(0, currentIndex) + 1,
            totalSteps: Math.max(1, sendNodes.length),
            daysSinceLastContact,
          },
          staticMessage: config.message || "",
          allowFreeText: false,
          triggerSource: "sequence_send_message_outside_window",
          sequenceExecution: {
            sequenceId: enrollment.sequenceId,
            enrollmentId,
            nodeId,
            nodeType: "SEND_MESSAGE",
            source: "execute_sequence_node",
          },
        });

        logger.info("executeSequenceNode.followUpTemplateAgentCompleted", {
          workspaceId,
          enrollmentId,
          leadId: lead.id,
          nodeId,
          traceId: plan.traceId,
          mode: plan.mode,
          templateId: plan.templateId || null,
        });

        if (plan.mode === "SEND_APPROVED_TEMPLATE" && plan.templateId) {
          effectiveTemplateId = plan.templateId;
        } else if (
          plan.mode === "WAITING_FOR_TEMPLATE_APPROVAL" &&
          plan.templateId
        ) {
          const executeAt = new Date(Date.now() + 10 * 60 * 1000);
          await prisma.sequenceEnrollment.update({
            where: { id: enrollmentId },
            data: {
              metadata: {
                ...enrollmentMeta,
                scheduledNodeId: nodeId,
                executeAt: executeAt.toISOString(),
                pendingFollowUpTemplateId: plan.templateId,
                pendingFollowUpTemplateName: plan.templateName || null,
                pendingFollowUpTemplateReason: plan.reason,
                pendingFollowUpTemplateAttemptCount:
                  Number(enrollmentMeta.pendingFollowUpTemplateAttemptCount || 0) + 1,
              },
            },
          });
          await touchLeadAutomationState({
            workspaceId,
            leadId: lead.id,
            status: "ACTIVE",
            patch: {
              currentStepKey: nodeId,
              replyRequired: false,
              handoffReason: null,
            },
          });
          timer.success({
            nodeType: node.type,
            action: "template_submitted_waiting_for_approval",
            templateId: plan.templateId,
            retryAt: executeAt,
          });
          return;
        } else {
          await markSequenceFailure(
            plan.humanHandoffReason ||
              plan.reason ||
              "The follow-up template agent could not produce an approved template plan.",
            architecture.whatsappFollowUp.allowHumanHandoff
              ? "TEMPLATE_NOT_APPROVED"
              : null
          );
          return;
        }
      }

      // If a templateId is configured or selected by the agent, use template-based sending
      if (effectiveTemplateId) {
        const template = await prisma.whatsAppTemplate.findUnique({
          where: { id: effectiveTemplateId },
        });

        if (!template) {
          await markSequenceFailure(
            "The selected WhatsApp template no longer exists.",
            "TEMPLATE_NOT_APPROVED"
          );
          return;
        }

        // Generate AI-powered variable values
        let variableValues: Record<string, string> = {};

        if (
          runtimeAiConfig?.apiKey &&
          architecture.whatsappFollowUp.allowTemplateVariableGeneration
        ) {
          try {
            logger.info("executeSequenceNode.aiVariableGenerationRequested", {
              workspaceId,
              enrollmentId,
              leadId: lead.id,
              nodeId,
              templateId: template.id,
              templateName: template.name,
              provider: runtimeAiConfig.provider,
              model: runtimeAiConfig.model,
            });
            const unifiedCtx = await buildUnifiedContext(workspaceId, lead.id);
            const allNodes = await prisma.sequenceNode.findMany({
              where: { sequenceId: enrollment.sequenceId },
            });
            const sendNodes = allNodes.filter((n) => n.type === "SEND_MESSAGE");
            const currentIndex = sendNodes.findIndex((n) => n.nodeId === nodeId);
            const lastMsg = await prisma.message.findFirst({
              where: { conversation: { leadId: lead.id, workspaceId }, role: "ASSISTANT" },
              orderBy: { createdAt: "desc" },
            });
            const daysSinceLastContact = lastMsg
              ? Math.floor((Date.now() - lastMsg.createdAt.getTime()) / 86400000)
              : 0;

            variableValues = await generateTemplateVariables(
              runtimeAiConfig.provider as LLMProvider,
              runtimeAiConfig.apiKey,
              runtimeAiConfig.model,
              {
                bodyText: template.bodyText,
                variables: (template.variables || []) as Array<{ name: string; description: string; example: string }>,
              },
              unifiedCtx,
              { step: currentIndex + 1, totalSteps: sendNodes.length, daysSinceLastContact }
            );
          } catch (e) {
            logger.error("executeSequenceNode.aiVariableGenerationFailed", e, {
              workspaceId,
              enrollmentId,
              leadId: lead.id,
              nodeId,
              templateId: template.id,
              templateName: template.name,
            });
          }
        }

        // Always set first_name from lead data
        variableValues.first_name = lead.name || lead.whatsappName || "there";
        if ("business_name" in variableValues) {
          const ws = await prisma.workspace.findUnique({ where: { id: workspaceId }, select: { name: true } });
          variableValues.business_name = ws?.name || variableValues.business_name;
        }

        const result = await sendTemplateMessage({
          workspaceId,
          leadId: lead.id,
          templateId: template.id,
          variableOverrides: variableValues,
        });
        logger.info("executeSequenceNode.templateSendAttempted", {
          workspaceId,
          enrollmentId,
          leadId: lead.id,
          nodeId,
          templateId: template.id,
          templateName: template.name,
          variableKeys: Object.keys(variableValues),
          within24h,
        });

        if (result.success && result.sentText) {
          const conversation = await prisma.conversation.findFirst({
            where: { leadId: lead.id, workspaceId },
            orderBy: { updatedAt: "desc" },
          });
          await createOutboundMessageRecord({
            workspaceId,
            leadId: lead.id,
            conversationId: conversation?.id,
            externalMessageId: result.messageId,
            templateId: template.id,
            templateName: template.name,
            sendMode: within24h ? "template_as_free_text" : "template",
            content: result.sentText,
            variableData: variableValues,
          });
          if (conversation) {
            await prisma.message.create({
              data: {
                conversationId: conversation.id,
                role: "ASSISTANT",
                content: result.sentText,
                whatsappMsgId: result.messageId,
                metadata: {
                  source: "sequence",
                  nodeId,
                  templateId: template.id,
                  templateName: template.name,
                  within24hWindow: within24h,
                  sentVia: within24h ? "free_text" : "template",
                },
              },
            });
          }
          await touchLeadAutomationState({
            workspaceId,
            leadId: lead.id,
            status: "WAITING_FOR_REPLY",
            patch: {
              lastOutboundAt: new Date(),
              replyRequired: true,
            },
          });
          await prisma.sequenceEnrollment.update({
            where: { id: enrollmentId },
            data: {
              metadata: {
                ...(enrollment.metadata as any || {}),
                pendingFollowUpTemplateId: null,
                pendingFollowUpTemplateName: null,
                pendingFollowUpTemplateReason: null,
                pendingFollowUpTemplateStatus: null,
                pendingFollowUpTemplateLastSync: null,
                pendingFollowUpTemplateAttemptCount: null,
              },
            },
          });
          shouldAdvance = true;
          logger.info("executeSequenceNode.templateSent", {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
            templateId: template.id,
            templateName: template.name,
          });
        } else {
          logger.error("executeSequenceNode.templateSendFailed", undefined, {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
            templateId: template.id,
            templateName: template.name,
            errorMessage: result.error || null,
          });
          await markSequenceFailure(
            result.error || "The WhatsApp template could not be sent.",
            "TEMPLATE_NOT_APPROVED"
          );
        }
        break;
      }

      // Fallback: No template configured — use AI-generated free text or static message
      // This only works within the 24h window
      if (
        !within24h &&
        architecture.orchestration.requireApprovedTemplateOutside24h
      ) {
        logger.warn("executeSequenceNode.freeTextBlockedOutside24h", {
          workspaceId,
          enrollmentId,
          leadId: lead.id,
          nodeId,
        });
        await markSequenceFailure(
          "Cannot send a free-text follow-up outside the 24-hour WhatsApp window without an approved template.",
          "TEMPLATE_NOT_APPROVED"
        );
        return;
      }

      let message: string;
      let assetId: string | null = null;

      if (runtimeAiConfig?.apiKey && architecture.whatsappFollowUp.allowAiGeneratedFreeText) {
        try {
          logger.info("executeSequenceNode.aiFollowUpGenerationRequested", {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
            provider: runtimeAiConfig.provider,
            model: runtimeAiConfig.model,
          });
          const unifiedCtx = await buildUnifiedContext(workspaceId, lead.id);

          const allNodes = await prisma.sequenceNode.findMany({
            where: { sequenceId: enrollment.sequenceId },
          });
          const sendNodes = allNodes.filter((n) => n.type === "SEND_MESSAGE");
          const currentIndex = sendNodes.findIndex((n) => n.nodeId === nodeId);

          const lastMsg = await prisma.message.findFirst({
            where: { conversation: { leadId: lead.id, workspaceId }, role: "ASSISTANT" },
            orderBy: { createdAt: "desc" },
          });
          const daysSinceLastContact = lastMsg
            ? Math.floor((Date.now() - lastMsg.createdAt.getTime()) / 86400000)
            : 0;

          const followUp = await generateFollowUp(
            runtimeAiConfig.provider as LLMProvider,
            runtimeAiConfig.apiKey,
            runtimeAiConfig.model,
            unifiedCtx,
            {
              step: currentIndex + 1,
              totalSteps: sendNodes.length,
              daysSinceLastContact,
            },
            workspace
                ? composeChannelSystemPrompt({
                    channel: "WHATSAPP_FOLLOW_UP",
                    basePrompt:
                    aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT,
                    workspaceName: workspace.name,
                    businessProfile: getWorkspaceBusinessProfile(
                      workspace.metadata
                  ),
                  agentArchitecture: architecture,
                })
              : aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT
          );
          message = followUp.message;
          assetId = followUp.assetId || null;
          logger.info("executeSequenceNode.aiFollowUpGenerated", {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
            messageLength: message.length,
            assetId,
          });
        } catch (e) {
          logger.error("executeSequenceNode.aiFollowUpGenerationFailed", e, {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
          });
          message = config.message || "";
          message = message
            .replace("{{name}}", lead.name || lead.whatsappName || "there")
            .replace("{{company}}", lead.company || "your company");
          logger.warn("executeSequenceNode.aiFollowUpFallbackToStaticMessage", {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
            fallbackMessageLength: message.length,
          });
        }
      } else {
        message = config.message || "";
        message = message
          .replace("{{name}}", lead.name || lead.whatsappName || "there")
          .replace("{{company}}", lead.company || "your company");
        logger.info("executeSequenceNode.staticMessagePrepared", {
          workspaceId,
          enrollmentId,
          leadId: lead.id,
          nodeId,
          messageLength: message.length,
        });
      }

      if (!message.trim()) {
        await markSequenceFailure(
          "The follow-up message is empty, so the sequence stopped instead of sending a blank message.",
          architecture.whatsappFollowUp.allowHumanHandoff
            ? "LOW_CONFIDENCE"
            : null
        );
        return;
      }

      const conversation = await prisma.conversation.findFirst({
        where: { leadId: lead.id, workspaceId },
        orderBy: { updatedAt: "desc" },
      });
      logger.info("executeSequenceNode.outboundReplyAttempting", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        usingAsset:
          Boolean(assetId) && architecture.whatsappFollowUp.allowAssetSelection,
        conversationId: conversation?.id || null,
        messageLength: message.length,
      });
      if (assetId && architecture.whatsappFollowUp.allowAssetSelection) {
        await sendBusinessAssetMessage({
          workspaceId,
          leadId: lead.id,
          conversationId: conversation?.id,
          assetId,
          to: lead.whatsappPhone,
          client,
          caption: message,
          sendMode: "sequence_asset",
        });
      } else {
        const msgId = await client.sendTextMessage(lead.whatsappPhone, message);
        await createOutboundMessageRecord({
          workspaceId,
          leadId: lead.id,
          conversationId: conversation?.id,
          externalMessageId: msgId,
          sendMode: "sequence_free_text",
          content: message,
        });

        if (conversation) {
          await prisma.message.create({
            data: {
              conversationId: conversation.id,
              role: "ASSISTANT",
              content: message,
              whatsappMsgId: msgId,
              metadata: {
                source: "sequence",
                nodeId,
                within24hWindow: true,
                sentVia: "free_text",
              },
            },
          });
        }
      }
      await touchLeadAutomationState({
        workspaceId,
        leadId: lead.id,
        status: "WAITING_FOR_REPLY",
        patch: {
          lastOutboundAt: new Date(),
          replyRequired: true,
        },
      });
      shouldAdvance = true;
      logger.info("executeSequenceNode.messageSent", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        usedAsset:
          Boolean(assetId) && architecture.whatsappFollowUp.allowAssetSelection,
      });
      break;
    }

    case "AI_CALL": {
      let call: TriggerAICallResult;
      try {
        call = await triggerAICall({
          workspaceId,
          leadId: lead.id,
          enrollmentId,
        });
      } catch (error) {
        await markSequenceFailure(
          error instanceof Error
            ? error.message
            : "The Vapi AI call could not be initiated.",
          "LOW_CONFIDENCE"
        );
        timer.fail(error, {
          nodeType: node.type,
          action: "ai_call_failed",
        });
        throw error;
      }

      const callInfo = call.leadFlow;
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
          metadata: {
            ...(enrollment.metadata as any || {}),
            completedByNodeId: nodeId,
            completionReason: "ai_call_triggered",
            aiCall: {
              provider: callInfo.provider,
              providerCallId: callInfo.providerCallId,
              callLogId: callInfo.callLogId,
              status: callInfo.status,
              assistantId: callInfo.assistantId,
              phoneNumberId: callInfo.phoneNumberId,
              conversationId: callInfo.conversationId,
              nodeId,
              triggeredAt: new Date().toISOString(),
            },
          },
        },
      });
      timer.success({
        nodeType: node.type,
        action: "ai_call_triggered",
        callId: callInfo.providerCallId,
        callLogId: callInfo.callLogId,
        assistantId: callInfo.assistantId,
      });
      return {
        nodeType: node.type,
        action: "ai_call_triggered",
        provider: callInfo.provider,
        callId: callInfo.providerCallId,
        callLogId: callInfo.callLogId,
        assistantId: callInfo.assistantId,
        phoneNumberId: callInfo.phoneNumberId,
        enrollmentId,
        leadId: lead.id,
      };
    }

    case "SCHEDULED_MESSAGE": {
      // Calculate exact target time: enrollment start + days offset, at specific time
      const delayDays = config.days || 0;
      const targetTime = config.time || "11:00";
      const [targetHour, targetMinute] = targetTime.split(":").map(Number);

      // Base date: enrollment started + delay days
      const baseDate = new Date(enrollment.startedAt);
      baseDate.setDate(baseDate.getDate() + delayDays);
      baseDate.setHours(targetHour, targetMinute, 0, 0);

      // If the target time already passed, schedule for the next day
      const executeAt = baseDate.getTime() > Date.now()
        ? baseDate
        : new Date(baseDate.getTime() + 86400000);
      logger.info("executeSequenceNode.scheduledMessagePlanned", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        delayDays,
        targetTime,
        executeAt,
        hasTemplate: Boolean(config.templateId),
      });

      // Store scheduled execution (include templateId if configured)
      const schedEdges = flowData.edges || [];
      const schedNextEdge = schedEdges.find((e: any) => e.source === nodeId);

      if (!schedNextEdge?.target) {
        await markSequenceFailure(
          "This scheduled message step is missing its next connected node.",
          "LOW_CONFIDENCE"
        );
        return;
      }

      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          metadata: {
            scheduledNodeId: schedNextEdge.target,
            executeAt: executeAt.toISOString(),
            waitNodeId: nodeId,
            scheduledMessage: config.message || "",
            ...(config.templateId ? {
              scheduledTemplateId: config.templateId,
              scheduledTemplateName: config.templateName || null,
            } : {}),
          },
        },
      });
      // The cron processor will pick this up, check if lead is qualified, and send
      timer.success({
        nodeType: node.type,
        scheduledFor: executeAt,
        nextNodeId: schedNextEdge.target,
        hasTemplate: Boolean(config.templateId),
      });
      return;
    }

    case "END": {
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      timer.success({
        nodeType: node.type,
        action: "sequence_completed",
      });
      return;
    }
  }

  // Find next node (END, WAIT, and SCHEDULED_MESSAGE are terminal — other nodes follow the first edge)
  if (!shouldAdvance) {
    timer.success({
      nodeType: node.type,
      shouldAdvance: false,
    });
    return;
  }

  const terminalTypes = ["END", "WAIT", "SCHEDULED_MESSAGE"];
  if (!terminalTypes.includes(node.type)) {
    const edges = flowData.edges || [];
    const nextEdge = edges.find((e: any) => e.source === nodeId);

    if (nextEdge) {
      logger.info("executeSequenceNode.advancingToNextNode", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        nextNodeId: nextEdge.target,
      });
      const nextResult = await executeSequenceNode({
        workspaceId,
        enrollmentId,
        nodeId: nextEdge.target,
      });
      timer.success({
        nodeType: node.type,
        nextNodeId: nextEdge.target,
      });
      return nextResult;
    } else {
      logger.warn("executeSequenceNode.noNextNodeFound", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
      });
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      timer.success({
        nodeType: node.type,
        action: "sequence_completed_no_next_edge",
      });
      return {
        nodeType: node.type,
        action: "sequence_completed_no_next_edge",
        enrollmentId,
        leadId: lead.id,
      };
    }
  }
}

// ─── TRIGGER VAPI AI CALL (ENRICHED CONTEXT) ────────────────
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

// ─── PROCESS KNOWLEDGE BASE DOCUMENT ──────────────────────────
export async function processKnowledgeDocument(data: {
  documentId: string;
  workspaceId: string;
  fileBuffer?: Buffer;
  requestId?: string;
  preserveExistingOnFailure?: boolean;
}) {
  const timer = logger.startTimer("processKnowledgeDocument", {
    requestId: data.requestId,
    workspaceId: data.workspaceId,
    documentId: data.documentId,
    hasInlineFileBuffer: Boolean(data.fileBuffer),
    inlineFileBufferBytes: data.fileBuffer?.byteLength || 0,
    preserveExistingOnFailure: Boolean(data.preserveExistingOnFailure),
  });
  let previousDocumentState: {
    status: "PROCESSING" | "READY" | "FAILED";
    chunkCount: number;
  } | null = null;
  try {
    const doc = await prisma.knowledgeDocument.findUnique({
      where: { id: data.documentId },
      include: { knowledgeBase: true },
    });
    if (!doc) throw new Error("Document not found");
    previousDocumentState = {
      status: doc.status,
      chunkCount: doc.chunkCount,
    };
    logger.info("processKnowledgeDocument.documentLoaded", {
      requestId: data.requestId,
      workspaceId: data.workspaceId,
      documentId: data.documentId,
      sourceType: doc.sourceType,
      fileName: doc.fileName,
      fileSize: doc.fileSize,
      mimeType: doc.mimeType,
      hasFileUrl: Boolean(doc.fileUrl),
      hasInlineContent: Boolean(doc.content),
      currentStatus: doc.status,
    });

    const aiConfig = await prisma.aIConfig.findUnique({
      where: { workspaceId: data.workspaceId },
      select: {
        provider: true,
        apiKey: true,
        embeddingProvider: true,
        embeddingApiKey: true,
        embeddingModel: true,
      },
    });

    const embeddingConfig = await resolveEmbeddingConfig(data.workspaceId, aiConfig);
    logger.info("processKnowledgeDocument.embeddingConfigResolved", {
      requestId: data.requestId,
      workspaceId: data.workspaceId,
      documentId: data.documentId,
      embeddingProvider: embeddingConfig.provider,
      embeddingModel: embeddingConfig.model,
    });
    const processOptions = {
      title: doc.title,
      label: doc.label,
      guide: doc.guide,
      sourceType: doc.sourceType,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
    };

    if (doc.sourceType === "TEXT" && doc.content) {
      logger.info("processKnowledgeDocument.textProcessingStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        contentLength: doc.content.length,
      });
      await processTextDocument(doc.id, doc.content, embeddingConfig, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
      });
      return;
    }

    if (doc.sourceType === "PDF" && doc.content && !data.fileBuffer && !doc.fileUrl) {
      logger.info("processKnowledgeDocument.pdfTextFallbackStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        contentLength: doc.content.length,
        fileName: doc.fileName || null,
        mimeType: doc.mimeType || null,
      });
      await processTextDocument(doc.id, doc.content, embeddingConfig, {
        ...processOptions,
        sourceType: "PDF",
      });
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        fallbackMode: "inline_pdf_text",
      });
      return;
    }

    if (doc.sourceType === "CSV" && doc.content && !data.fileBuffer && !doc.fileUrl) {
      logger.info("processKnowledgeDocument.csvContentFallbackStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        contentLength: doc.content.length,
        fileName: doc.fileName || null,
        mimeType: doc.mimeType || null,
      });
      await processCSVDocument(
        doc.id,
        Buffer.from(doc.content, "utf8"),
        embeddingConfig,
        processOptions
      );
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        fallbackMode: "inline_csv_content",
      });
      return;
    }

    if (doc.sourceType === "TXT" && doc.content && !data.fileBuffer && !doc.fileUrl) {
      logger.info("processKnowledgeDocument.txtContentFallbackStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        contentLength: doc.content.length,
        fileName: doc.fileName || null,
        mimeType: doc.mimeType || null,
      });
      await processTXTDocument(
        doc.id,
        Buffer.from(doc.content, "utf8"),
        embeddingConfig,
        processOptions
      );
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        fallbackMode: "inline_txt_content",
      });
      return;
    }

    if (doc.sourceType === "PDF" && (data.fileBuffer || doc.fileUrl)) {
      const buffer =
        data.fileBuffer ||
        (doc.fileUrl ? await readKnowledgeBaseFile(doc.fileUrl) : null);
      if (!buffer) {
        throw new Error("PDF file data is missing for processing.");
      }
      logger.info("processKnowledgeDocument.pdfProcessingStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        bufferSource: data.fileBuffer ? "inline" : "storage",
        bufferBytes: buffer.byteLength,
        fileUrl: data.fileBuffer ? null : doc.fileUrl || null,
      });
      await processPDFDocument(doc.id, buffer, embeddingConfig, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
      });
      return;
    }

    if (doc.sourceType === "CSV" && (data.fileBuffer || doc.fileUrl)) {
      const buffer =
        data.fileBuffer ||
        (doc.fileUrl ? await readKnowledgeBaseFile(doc.fileUrl) : null);
      if (!buffer) {
        throw new Error("CSV file data is missing for processing.");
      }
      logger.info("processKnowledgeDocument.csvProcessingStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        bufferSource: data.fileBuffer ? "inline" : "storage",
        bufferBytes: buffer.byteLength,
        fileUrl: data.fileBuffer ? null : doc.fileUrl || null,
      });
      await processCSVDocument(doc.id, buffer, embeddingConfig, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
      });
      return;
    }

    if (doc.sourceType === "TXT" && (data.fileBuffer || doc.fileUrl)) {
      const buffer =
        data.fileBuffer ||
        (doc.fileUrl ? await readKnowledgeBaseFile(doc.fileUrl) : null);
      if (!buffer) {
        throw new Error("TXT file data is missing for processing.");
      }
      logger.info("processKnowledgeDocument.txtProcessingStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        bufferSource: data.fileBuffer ? "inline" : "storage",
        bufferBytes: buffer.byteLength,
        fileUrl: data.fileBuffer ? null : doc.fileUrl || null,
      });
      await processTXTDocument(doc.id, buffer, embeddingConfig, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
      });
      return;
    }

    throw new Error("Document content is missing or unsupported for processing.");
  } catch (error) {
    const shouldRestoreExisting =
      data.preserveExistingOnFailure &&
      previousDocumentState?.status === "READY" &&
      previousDocumentState.chunkCount > 0;
    const restoredDocumentState = shouldRestoreExisting
      ? previousDocumentState
      : null;
    await prisma.knowledgeDocument.updateMany({
      where: { id: data.documentId },
      data: restoredDocumentState
        ? {
            status: restoredDocumentState.status,
            chunkCount: restoredDocumentState.chunkCount,
          }
        : { status: "FAILED" },
    });
    logger.error("processKnowledgeDocument.failed", error, {
      requestId: data.requestId,
      workspaceId: data.workspaceId,
      documentId: data.documentId,
      preservedExistingChunks: shouldRestoreExisting,
    });
    timer.fail(error, {
      requestId: data.requestId,
      workspaceId: data.workspaceId,
      documentId: data.documentId,
    });
    throw error;
  }
}

// ─── CRM SYNC ─────────────────────────────────────────────────
export async function syncLeadToCrm(data: {
  workspaceId: string;
  leadId: string;
  trigger: string;
}) {
  const { workspaceId, leadId, trigger } = data;
  const timer = logger.startTimer("syncLeadToCrm", {
    workspaceId,
    leadId,
    trigger,
  });

  const [crmConfig, lead] = await Promise.all([
    prisma.crmConfig.findUnique({ where: { workspaceId } }),
    prisma.lead.findUnique({ where: { id: leadId } }),
  ]);

  if (!crmConfig?.isActive) {
    timer.success({ skipped: true, reason: "crm_inactive" });
    return;
  }
  if (!lead) {
    const error = new Error("Lead not found");
    timer.fail(error);
    throw error;
  }

  if (trigger === "qualified" && !crmConfig.syncOnQualify) {
    timer.success({ skipped: true, reason: "sync_on_qualify_disabled" });
    return;
  }
  if (trigger === "booked" && !crmConfig.syncOnBooked) {
    timer.success({ skipped: true, reason: "sync_on_booked_disabled" });
    return;
  }
  if (trigger === "qualified" && lead.score < crmConfig.minScoreToSync) {
    timer.success({
      skipped: true,
      reason: "score_below_threshold",
      score: lead.score,
      minScoreToSync: crmConfig.minScoreToSync,
    });
    return;
  }

  // Check existing sync
  const existingSync = await prisma.crmSyncLog.findFirst({
    where: { leadId, workspaceId, status: "SUCCESS", action: "CREATE_LEAD" },
    orderBy: { createdAt: "desc" },
  });

  const client = createCrmClient({
    provider: crmConfig.provider as CrmProvider,
    apiKey: crmConfig.apiKey,
    instanceUrl: crmConfig.instanceUrl || undefined,
    accessToken: crmConfig.accessToken || undefined,
  });

  const leadData: CrmLeadData = {
    name: lead.name || lead.whatsappName || undefined,
    email: lead.email || undefined,
    phone: lead.whatsappPhone,
    company: lead.company || undefined,
    score: lead.score,
    status: lead.status,
    tags: lead.tags || [],
    metadata: (lead.metadata || {}) as Record<string, unknown>,
    source: "LeadFlow AI",
  };

  const fieldMapping = crmConfig.fieldMapping as Record<string, string> | null;
  let result;
  let action: "CREATE_LEAD" | "UPDATE_LEAD";

  if (existingSync?.crmRecordId) {
    action = "UPDATE_LEAD";
    result = await client.updateLead(existingSync.crmRecordId, leadData, fieldMapping || undefined);
  } else {
    action = "CREATE_LEAD";
    result = await client.createLead(leadData, fieldMapping || undefined);
  }

  await prisma.crmSyncLog.create({
    data: {
      workspaceId,
      leadId,
      provider: crmConfig.provider,
      crmRecordId: result.crmRecordId,
      action,
      status: result.success ? "SUCCESS" : "FAILED",
      payload: leadData as any,
      response: result.rawResponse as any,
      errorMessage: result.error,
    },
  });

  if (!result.success) {
    const error = new Error(`CRM sync failed: ${result.error}`);
    timer.fail(error, {
      action,
      provider: crmConfig.provider,
    });
    throw error;
  }

  timer.success({
    action,
    provider: crmConfig.provider,
    crmRecordId: result.crmRecordId,
  });
  return { action, crmRecordId: result.crmRecordId };
}

// ─── CANCEL ACTIVE SEQUENCES ON LEAD REPLY ────────────────────
export async function cancelSequencesOnReply(workspaceId: string, leadId: string) {
  const timer = logger.startTimer("cancelSequencesOnReply", {
    workspaceId,
    leadId,
  });
  const cancelledAt = new Date();
  const result = await prisma.sequenceEnrollment.updateMany({
    where: { leadId, status: "ACTIVE" },
    data: {
      status: "CANCELLED",
      completedAt: cancelledAt,
    },
  });

  await touchLeadAutomationState({
    workspaceId,
    leadId,
    status: "ACTIVE",
    patch: {
      activeSequenceId: null,
      activeEnrollmentId: null,
      currentStepKey: null,
      replyRequired: false,
    },
  });

  timer.success({
    cancelledCount: result.count,
  });
  return result.count;
}
