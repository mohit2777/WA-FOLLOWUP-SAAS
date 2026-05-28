import { prisma } from "@/lib/db";
import type { PriyaCompactMemory } from "@/lib/ai/priya-memory";
import {
  normalizePriyaWhatsAppAgentOutput,
  type PriyaWhatsAppAgentOutput,
  type PriyaToolRequest,
} from "@/lib/ai/priya-contract";
import type {
  AgentToolDefinition,
  AgentToolExecutionRecord,
} from "@/lib/ai/chat-agent-types";
import type { PriyaLiveToolName } from "@/lib/ai/priya-live-tool-prompt";
import { searchKnowledgeBaseDetailed } from "@/lib/ai/rag";
import {
  getWorkspaceAssetCatalogItem,
  listWorkspaceAssetCatalog,
} from "@/lib/business-assets";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import {
  recordLeadTimelineEvent,
  refreshLeadMemory,
} from "@/lib/automation/memory";
import { cancelDeterministicRoutingJobsForLead } from "@/lib/services/lead-routing";
import { createLogger } from "@/lib/logging";
import { getWorkspaceAgentArchitecture } from "@/lib/workspace-profile";

const logger = createLogger({ component: "priyaWhatsAppTools" });
type WorkspaceAgentArchitecture = ReturnType<
  typeof getWorkspaceAgentArchitecture
>;

type PriyaToolExecutionContext = {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  latestUserMessage: string;
  architecture: WorkspaceAgentArchitecture;
  compactMemory: PriyaCompactMemory;
};

type PriyaLiveToolContext = PriyaToolExecutionContext;

type PriyaLiveToolState = {
  stagedAssetId: string | null;
  stagedAssetCaption: string | null;
  handoffRequested: boolean;
};

export function createPriyaWhatsAppLiveTools(
  input: PriyaLiveToolContext,
  options?: {
    enabledToolNames?: readonly PriyaLiveToolName[];
  },
): AgentToolDefinition<PriyaWhatsAppAgentOutput>[] {
  const state: PriyaLiveToolState = {
    stagedAssetId: null,
    stagedAssetCaption: null,
    handoffRequested: false,
  };

  const tools: AgentToolDefinition<PriyaWhatsAppAgentOutput>[] = [
    {
      name: "lookupLeadContext",
      description:
        "Read the current WhatsApp lead session memory, known preferences, open questions, recent message count, last assistant action, assigned consultant label, and durable lead summary. Use only when the preloaded memory is not enough or the lead asks about prior context.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "The specific prior-context question or memory need.",
          },
        },
        additionalProperties: false,
      },
      execute: async (args) => {
        const request = buildToolRequest("LOOKUP_LEAD_CONTEXT", args);
        return {
          result: executeLeadContextLookup(input, request).result,
        };
      },
    },
    {
      name: "lookupKnowledge",
      description:
        "Search workspace TXT/CSV knowledge for factual business, project, pricing, amenity, availability, policy, or process questions. Use before answering factual questions when preloaded context is insufficient.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "The exact workspace knowledge question to search.",
          },
        },
        required: ["query"],
        additionalProperties: false,
      },
      execute: async (args) => {
        const request = buildToolRequest("LOOKUP_KNOWLEDGE", args);
        return {
          result: (await executeKnowledgeLookup(input, request)).result,
        };
      },
    },
    {
      name: "requestImageSend",
      description:
        "Ask the app to validate and stage a workspace-owned image asset for WhatsApp delivery. Never pass arbitrary external image URLs; use a query or known workspace asset id.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description:
              "The image intent, such as brochure, floor plan, logo, project photo, or map.",
          },
          assetId: {
            type: ["string", "null"],
            description:
              "Optional known workspace asset id. The app validates workspace ownership.",
          },
          caption: {
            type: ["string", "null"],
            description: "Optional short caption for the staged image.",
          },
        },
        additionalProperties: false,
      },
      execute: async (args) => {
        const request = buildToolRequest("SEND_IMAGE", args);
        const result = await executeImageRequest(input, request);
        const imageResult = result.executedTools
          .map((tool) => tool.result)
          .find((value): value is Record<string, unknown> =>
            Boolean(value && typeof value === "object" && "accepted" in value),
          );

        if (result.stagedAssetId) {
          state.stagedAssetId = result.stagedAssetId;
          state.stagedAssetCaption = result.stagedAssetCaption;
        }

        return {
          result: imageResult || {
            accepted: false,
            reason: "image_request_failed",
          },
        };
      },
    },
    {
      name: "requestHumanHandoff",
      description:
        "Request a human handoff when the lead asks for a person, the situation is risky, or Priya is not confident enough to continue. The app owns the actual handoff state transition.",
      parameters: {
        type: "object",
        properties: {
          reason: {
            type: "string",
            description:
              "Short reason: customer_requested_human, low_confidence, compliance_risk, high_value_lead, or other.",
          },
          note: {
            type: ["string", "null"],
            description: "Optional short note for the human teammate.",
          },
        },
        additionalProperties: false,
      },
      execute: async (args) => {
        const request = buildToolRequest("HUMAN_HANDOFF", {
          reason: readArg(args, "reason") || readArg(args, "note"),
          query: readArg(args, "note"),
        });
        const record = await executeHumanHandoffRequest(input, request);
        const result =
          record.result && typeof record.result === "object"
            ? (record.result as Record<string, unknown>)
            : {};
        state.handoffRequested = Boolean(result.success);
        return { result };
      },
    },
    {
      name: "finalizePriyaWhatsAppTurn",
      description:
        "Finalize the WhatsApp turn after any needed tools. This is required exactly once. Return Priya's simplified app-bound JSON fields here; the app will send only reply and will own all workflow decisions.",
      parameters: {
        type: "object",
        properties: {
          reply: { type: "string" },
          collectedData: {
            type: "object",
            properties: {
              budget: { type: ["string", "null"] },
              timeline: { type: ["string", "null"] },
              location: { type: ["string", "null"] },
              propertyType: { type: ["string", "null"] },
              purpose: { type: ["string", "null"] },
              loanApproval: { type: ["string", "null"] },
              otherPreferences: {
                type: "array",
                items: { type: "string" },
              },
            },
            additionalProperties: false,
          },
          leadSummary: { type: "string" },
          scoreSignal: { type: ["number", "null"] },
          statusSignal: {
            type: "string",
            enum: [
              "NEW",
              "QUALIFYING",
              "INTERESTED",
              "QUALIFIED",
              "NOT_INTERESTED",
              "HANDOFF_NEEDED",
              "UNKNOWN",
            ],
          },
          handoffRequested: { type: "boolean" },
          confidence: { type: "number" },
          toolRequests: {
            type: "array",
            items: {
              type: "object",
              properties: {
                type: {
                  type: "string",
                  enum: [
                    "LOOKUP_LEAD_CONTEXT",
                    "LOOKUP_KNOWLEDGE",
                    "SEND_IMAGE",
                    "HUMAN_HANDOFF",
                  ],
                },
                query: { type: ["string", "null"] },
                assetId: { type: ["string", "null"] },
                imageUrl: { type: ["string", "null"] },
                caption: { type: ["string", "null"] },
                reason: { type: ["string", "null"] },
              },
              additionalProperties: false,
            },
          },
        },
        required: ["reply", "collectedData", "leadSummary", "statusSignal"],
        additionalProperties: false,
      },
      execute: async (args) => {
        const output = normalizePriyaWhatsAppAgentOutput({
          ...args,
          handoffRequested:
            Boolean(args.handoffRequested) || state.handoffRequested,
          toolRequests: buildFinalToolRequests(args.toolRequests, state),
        });
        return {
          result: {
            accepted: true,
            hasStagedAsset: Boolean(state.stagedAssetId),
            handoffRequested: output.handoffRequested,
          },
          stop: true,
          finalPayload: output,
        };
      },
    },
  ];

  if (!options?.enabledToolNames) {
    return tools;
  }

  const enabled = new Set<PriyaLiveToolName>([
    ...options.enabledToolNames,
    "finalizePriyaWhatsAppTurn",
  ]);
  return tools.filter((tool) => enabled.has(tool.name as PriyaLiveToolName));
}

function executeLeadContextLookup(
  input: PriyaToolExecutionContext,
  request: PriyaToolRequest,
): AgentToolExecutionRecord {
  const startedAt = Date.now();
  return {
    name: "lookupLeadContext",
    arguments: {
      query: request.query || input.latestUserMessage || null,
      source: "priya_contract",
    },
    result: {
      success: true,
      sessionKey: input.compactMemory.sessionKey,
      lead: input.compactMemory.lead,
      durableSummary: input.compactMemory.durableSummary,
      knownPreferences: input.compactMemory.knownPreferences,
      openQuestions: input.compactMemory.openQuestions,
      lastAssistantAction: input.compactMemory.lastAssistantAction,
      recentMessageCount: input.compactMemory.recentMessages.length,
    },
    executedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
  };
}

function buildToolRequest(
  type: PriyaToolRequest["type"],
  args: Record<string, unknown>,
): PriyaToolRequest {
  return {
    type,
    query: readArg(args, "query"),
    imageUrl: readArg(args, "imageUrl"),
    assetId: readArg(args, "assetId"),
    caption: readArg(args, "caption"),
    reason: readArg(args, "reason"),
  };
}

function buildFinalToolRequests(
  value: unknown,
  state: PriyaLiveToolState,
): PriyaToolRequest[] {
  const rawRequests = Array.isArray(value) ? value : value ? [value] : [];
  const requests = rawRequests
    .map(normalizeFinalToolRequest)
    .filter((request): request is PriyaToolRequest => Boolean(request));

  if (
    state.stagedAssetId &&
    !requests.some(
      (request) =>
        request.type === "SEND_IMAGE" &&
        request.assetId === state.stagedAssetId,
    )
  ) {
    requests.push({
      type: "SEND_IMAGE",
      query: null,
      imageUrl: null,
      assetId: state.stagedAssetId,
      caption: state.stagedAssetCaption,
      reason: "Workspace image asset staged through requestImageSend.",
    });
  }

  if (
    state.handoffRequested &&
    !requests.some((request) => request.type === "HUMAN_HANDOFF")
  ) {
    requests.push({
      type: "HUMAN_HANDOFF",
      query: null,
      imageUrl: null,
      assetId: null,
      caption: null,
      reason: "Human handoff was accepted through requestHumanHandoff.",
    });
  }

  return requests;
}

function normalizeFinalToolRequest(value: unknown): PriyaToolRequest | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const type = String(record.type || "")
    .trim()
    .toUpperCase();
  if (
    type !== "LOOKUP_LEAD_CONTEXT" &&
    type !== "LOOKUP_KNOWLEDGE" &&
    type !== "SEND_IMAGE" &&
    type !== "HUMAN_HANDOFF"
  ) {
    return null;
  }

  return {
    type,
    query: readArg(record, "query"),
    imageUrl: readArg(record, "imageUrl"),
    assetId: readArg(record, "assetId"),
    caption: readArg(record, "caption"),
    reason: readArg(record, "reason"),
  };
}

function readArg(args: Record<string, unknown>, key: string) {
  const value = args[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

async function executeKnowledgeLookup(
  input: PriyaToolExecutionContext,
  request: PriyaToolRequest,
): Promise<AgentToolExecutionRecord> {
  const startedAt = Date.now();
  const query = request.query || input.latestUserMessage;

  try {
    const matches = await searchKnowledgeBaseDetailed(
      input.workspaceId,
      query,
      {
        topK: 4,
      },
    );
    return {
      name: "lookupKnowledge",
      arguments: {
        query,
        source: "priya_contract",
      },
      result: {
        success: true,
        answerable: matches.length > 0,
        noMatchPolicy:
          matches.length > 0
            ? null
            : "Do not invent facts. Tell the lead you will check and ask one safe next question or request human handoff if needed.",
        matches: matches.map((match) => ({
          documentId: match.documentId,
          chunkId: match.chunkId,
          chunkIndex: match.chunkIndex,
          title: match.title,
          label: match.label,
          guide: match.guide,
          sourceType: match.sourceType,
          fileName: match.fileName,
          similarity: match.similarity,
          contentPreview: match.content.replace(/\s+/g, " ").slice(0, 360),
        })),
      },
      executedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    logger.warn("createPriyaWhatsAppLiveTools.knowledgeLookupFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      error,
    });
    return {
      name: "lookupKnowledge",
      arguments: {
        query,
        source: "priya_contract",
      },
      result: {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      },
      executedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
    };
  }
}

async function executeImageRequest(
  input: PriyaToolExecutionContext,
  request: PriyaToolRequest,
): Promise<{
  stagedAssetId: string | null;
  stagedAssetCaption: string | null;
  executedTools: AgentToolExecutionRecord[];
}> {
  const startedAt = Date.now();
  const query = request.query || request.caption || input.latestUserMessage;

  if (
    !input.architecture.orchestration.useBusinessAssets ||
    !input.architecture.whatsappQualification.allowAssetSelection
  ) {
    return {
      stagedAssetId: null,
      stagedAssetCaption: null,
      executedTools: [
        {
          name: "requestImageSend",
          arguments: {
            query,
            assetId: request.assetId,
            hasImageUrl: Boolean(request.imageUrl),
            source: "priya_contract",
          },
          result: {
            accepted: false,
            reason: "business_assets_disabled",
          },
          executedAt: new Date().toISOString(),
          durationMs: Date.now() - startedAt,
        },
      ],
    };
  }

  const requestedAsset = request.assetId
    ? await getWorkspaceAssetCatalogItem(input.workspaceId, request.assetId)
    : null;
  const searchedAssets = await listWorkspaceAssetCatalog(input.workspaceId, {
    query,
    limit: 6,
  });
  const assets = requestedAsset
    ? [
        requestedAsset,
        ...searchedAssets.filter((asset) => asset.id !== requestedAsset.id),
      ]
    : searchedAssets;
  const selectedAsset = requestedAsset || assets[0] || null;

  const listRecord: AgentToolExecutionRecord = {
    name: "listBusinessAssets",
    arguments: {
      query,
      requestedAssetId: request.assetId,
      source: "priya_contract",
    },
    result: {
      assets: assets.slice(0, 6).map((asset) => ({
        id: asset.id,
        title: asset.title,
        description: asset.description,
        usageGuide: asset.usageGuide,
        tags: asset.tags,
      })),
    },
    executedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
  };

  if (!selectedAsset) {
    return {
      stagedAssetId: null,
      stagedAssetCaption: null,
      executedTools: [
        listRecord,
        {
          name: "requestImageSend",
          arguments: {
            query,
            assetId: request.assetId,
            hasImageUrl: Boolean(request.imageUrl),
            source: "priya_contract",
          },
          result: {
            accepted: false,
            reason: request.imageUrl
              ? "image_url_not_allowed_without_workspace_asset"
              : "no_matching_workspace_asset",
          },
          executedAt: new Date().toISOString(),
          durationMs: Date.now() - startedAt,
        },
      ],
    };
  }

  const caption = request.caption || null;

  return {
    stagedAssetId: selectedAsset.id,
    stagedAssetCaption: caption,
    executedTools: [
      listRecord,
      {
        name: "requestImageSend",
        arguments: {
          query,
          assetId: selectedAsset.id,
          caption,
          source: "priya_contract",
        },
        result: {
          accepted: true,
          assetId: selectedAsset.id,
          assetTitle: selectedAsset.title,
          hasCaption: Boolean(caption),
          message: "Workspace asset validated and staged for WhatsApp send.",
        },
        executedAt: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
      },
    ],
  };
}

async function executeHumanHandoffRequest(
  input: PriyaToolExecutionContext,
  request: PriyaToolRequest,
): Promise<AgentToolExecutionRecord> {
  const startedAt = Date.now();
  const reason = normalizeHandoffReason(request.reason);
  const note =
    request.reason || request.query || "Priya requested human handoff.";

  if (!input.architecture.whatsappQualification.allowHumanHandoff) {
    return {
      name: "requestHumanHandoff",
      arguments: {
        reason,
        note,
        source: "priya_contract",
      },
      result: {
        success: false,
        reason: "human_handoff_disabled",
      },
      executedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
    };
  }

  await prisma.conversation.update({
    where: { id: input.conversationId },
    data: { isAiEnabled: false },
  });

  await touchLeadAutomationState({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    status: "HANDOFF_REQUIRED",
    patch: {
      handoffReason: reason,
      replyRequired: false,
      lastAiConfidence: null,
      lastAiDecision: {
        source: "priya_contract",
        tool: "requestHumanHandoff",
        reason,
        note,
      },
    },
  });

  await cancelDeterministicRoutingJobsForLead({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    reason: "priya_contract_handoff",
  }).catch((error) => {
    logger.warn("createPriyaWhatsAppLiveTools.cancelRoutingFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      error,
    });
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "HANDOFF_CHANGED",
    source: "PRIYA_WHATSAPP_TOOL",
    summary: `Priya requested human handoff (${reason.toLowerCase()}).`,
    conversationId: input.conversationId,
    details: {
      reason,
      note,
      source: "priya_contract",
    },
  }).catch((error) => {
    logger.warn("createPriyaWhatsAppLiveTools.timelineFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      error,
    });
  });

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "light",
  }).catch((error) => {
    logger.warn("createPriyaWhatsAppLiveTools.memoryRefreshFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      error,
    });
  });

  return {
    name: "requestHumanHandoff",
    arguments: {
      reason,
      note,
      source: "priya_contract",
    },
    result: {
      success: true,
      handoffReason: reason,
      message: "Human handoff requested successfully.",
    },
    executedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
  };
}

function normalizeHandoffReason(reason: string | null) {
  const normalized = String(reason || "")
    .trim()
    .toLowerCase();
  if (normalized.includes("compliance")) return "COMPLIANCE_RISK";
  if (normalized.includes("high_value") || normalized.includes("premium")) {
    return "HIGH_VALUE_LEAD";
  }
  if (
    normalized.includes("customer") ||
    normalized.includes("human") ||
    normalized.includes("person") ||
    normalized.includes("consultant")
  ) {
    return "CUSTOMER_REQUESTED_HUMAN";
  }
  return "LOW_CONFIDENCE";
}
