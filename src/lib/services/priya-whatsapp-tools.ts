import { prisma } from "@/lib/db";
import type { QualificationResult } from "@/lib/ai/qualify";
import type { PriyaCompactMemory } from "@/lib/ai/priya-memory";
import type { PriyaToolRequest } from "@/lib/ai/priya-contract";
import type { AgentToolExecutionRecord } from "@/lib/ai/chat-agent-types";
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
type WorkspaceAgentArchitecture = ReturnType<typeof getWorkspaceAgentArchitecture>;

export type PriyaWhatsAppToolExecutionResult = {
  qualification: QualificationResult;
  executedTools: AgentToolExecutionRecord[];
};

type PriyaToolExecutionContext = {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  latestUserMessage: string;
  qualification: QualificationResult;
  architecture: WorkspaceAgentArchitecture;
  compactMemory: PriyaCompactMemory;
};

export async function executePriyaWhatsAppToolRequests(
  input: PriyaToolExecutionContext
): Promise<PriyaWhatsAppToolExecutionResult> {
  const requests = collectExecutablePriyaToolRequests(input.qualification);
  if (requests.length === 0) {
    return {
      qualification: input.qualification,
      executedTools: [],
    };
  }

  let qualification = input.qualification;
  const executedTools: AgentToolExecutionRecord[] = [];

  for (const request of requests.slice(0, 4)) {
    switch (request.type) {
      case "LOOKUP_LEAD_CONTEXT":
        executedTools.push(executeLeadContextLookup(input, request));
        break;
      case "LOOKUP_KNOWLEDGE":
        executedTools.push(await executeKnowledgeLookup(input, request));
        break;
      case "SEND_IMAGE": {
        const result = await executeImageRequest(input, request, qualification);
        qualification = result.qualification;
        executedTools.push(...result.executedTools);
        break;
      }
      case "HUMAN_HANDOFF":
        executedTools.push(await executeHumanHandoffRequest(input, request));
        break;
      case "NONE":
        break;
    }
  }

  return { qualification, executedTools };
}

export function collectExecutablePriyaToolRequests(
  qualification: QualificationResult
): PriyaToolRequest[] {
  const embedded = Array.isArray(qualification.priyaToolRequests)
    ? qualification.priyaToolRequests
    : [];
  const requests = embedded.filter((request) => request.type !== "NONE");
  const hasHandoffRequest = requests.some(
    (request) => request.type === "HUMAN_HANDOFF"
  );

  if (qualification.priyaHandoffRequested && !hasHandoffRequest) {
    requests.push({
      type: "HUMAN_HANDOFF",
      query: null,
      imageUrl: null,
      assetId: null,
      caption: null,
      reason: "Priya set handoffRequested true.",
    });
  }

  return dedupePriyaToolRequests(requests);
}

function executeLeadContextLookup(
  input: PriyaToolExecutionContext,
  request: PriyaToolRequest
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

async function executeKnowledgeLookup(
  input: PriyaToolExecutionContext,
  request: PriyaToolRequest
): Promise<AgentToolExecutionRecord> {
  const startedAt = Date.now();
  const query = request.query || input.latestUserMessage;

  try {
    const matches = await searchKnowledgeBaseDetailed(input.workspaceId, query, {
      topK: 4,
    });
    return {
      name: "lookupKnowledge",
      arguments: {
        query,
        source: "priya_contract",
      },
      result: {
        success: true,
        answerable: matches.length > 0,
        matches: matches.map((match) => ({
          title: match.title,
          label: match.label,
          guide: match.guide,
          sourceType: match.sourceType,
          similarity: match.similarity,
          contentPreview: match.content.replace(/\s+/g, " ").slice(0, 360),
        })),
      },
      executedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    logger.warn("executePriyaWhatsAppToolRequests.knowledgeLookupFailed", {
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
  qualification: QualificationResult
): Promise<{
  qualification: QualificationResult;
  executedTools: AgentToolExecutionRecord[];
}> {
  const startedAt = Date.now();
  const query = request.query || request.caption || input.latestUserMessage;

  if (
    !input.architecture.orchestration.useBusinessAssets ||
    !input.architecture.whatsappQualification.allowAssetSelection
  ) {
    return {
      qualification,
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
      qualification,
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

  const caption = request.caption || qualification.assetCaption || null;
  const updatedQualification = {
    ...qualification,
    assetId: selectedAsset.id,
    assetCaption: caption,
  };

  return {
    qualification: updatedQualification,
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
  request: PriyaToolRequest
): Promise<AgentToolExecutionRecord> {
  const startedAt = Date.now();
  const reason = normalizeHandoffReason(request.reason);
  const note = request.reason || request.query || "Priya requested human handoff.";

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
      lastAiConfidence: input.qualification.priyaConfidence ?? null,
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
    logger.warn("executePriyaWhatsAppToolRequests.cancelRoutingFailed", {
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
    logger.warn("executePriyaWhatsAppToolRequests.timelineFailed", {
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
    logger.warn("executePriyaWhatsAppToolRequests.memoryRefreshFailed", {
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

function dedupePriyaToolRequests(requests: PriyaToolRequest[]) {
  const seen = new Set<string>();
  return requests.filter((request) => {
    const key = [
      request.type,
      request.query || "",
      request.assetId || "",
      request.caption || "",
      request.reason || "",
    ].join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function normalizeHandoffReason(reason: string | null) {
  const normalized = String(reason || "").trim().toLowerCase();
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
