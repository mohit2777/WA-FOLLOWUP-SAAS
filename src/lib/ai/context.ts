import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import {
  formatKnowledgeMatches,
  searchKnowledgeBaseDetailed,
  type KnowledgeMatch,
} from "@/lib/ai/rag";
import type { ChatMessage } from "@/lib/ai/llm";
import {
  resolveEmbeddingConfig,
  type ResolvedEmbeddingConfig,
} from "@/lib/ai/embeddings";
import { buildAssetCatalogText } from "@/lib/business-assets";
import { createLogger } from "@/lib/logging";
import { isMissingTableError } from "@/lib/prisma-errors";
import {
  formatLeadInteractionMemoryForPrompt,
  getLeadInteractionMemory,
  type LeadInteractionMemory,
} from "@/lib/lead-interaction-memory";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceBusinessProfile,
} from "@/lib/workspace-profile";
import {
  formatConsultantForPrompt,
  type ConsultantSnapshot,
} from "@/lib/consultants";

const logger = createLogger({ component: "unifiedContext" });

type LeadMemoryRecord = {
  summary: string | null;
  latestUserIntent: string | null;
  relationshipStage: string | null;
  nextBestAction: string | null;
  openQuestions: string[];
  lastInboundAt: Date | null;
  lastOutboundAt: Date | null;
  lastCallAt: Date | null;
  lastCallOutcome: string | null;
} | null;

type LeadWithOptionalMemory = {
  id: string;
  name: string | null;
  whatsappName: string | null;
  company: string | null;
  whatsappPhone: string;
  score: number;
  status: string;
  tags: string[];
  email: string | null;
  metadata: Prisma.JsonValue | null;
  memory: LeadMemoryRecord;
  assignedConsultant: ConsultantSnapshot | null;
} | null;

export interface UnifiedContext {
  /** Chat messages formatted for LLM consumption */
  chatHistory: ChatMessage[];
  /** Summarized call outcomes (transcripts + results) */
  callContext: string;
  /** Durable lead memory built from prior interactions */
  leadMemory: {
    summary: string;
    latestUserIntent?: string;
    relationshipStage?: string;
    nextBestAction?: string;
    openQuestions: string[];
    lastInboundAt?: string;
    lastOutboundAt?: string;
    lastCallAt?: string;
    lastCallOutcome?: string;
  } | null;
  /** Structured cross-channel memory: messages, media sends, follow-ups, bookings, calls */
  interactionMemory: LeadInteractionMemory | null;
  interactionMemoryContext: string;
  temporalContext: {
    currentDateTime: string;
    currentDate: string;
    timezone: string;
    lastInboundAt?: string;
    lastOutboundAt?: string;
    lastCallAt?: string;
    lastCallOutcome?: string;
    daysSinceLastInbound?: number;
    daysSinceLastOutbound?: number;
    daysSinceLastCall?: number;
  };
  businessAssets: Array<{
    id: string;
    title: string;
    description: string | null;
    usageGuide: string | null;
    tags: string[];
  }>;
  /** RAG knowledge base context relevant to the conversation */
  knowledgeContext: string;
  knowledgeMatches: KnowledgeMatch[];
  /** Lead profile info */
  leadProfile: {
    name: string;
    company: string;
    phone: string;
    score: number;
    status: string;
    tags: string[];
    email?: string;
    assignedConsultant?: ConsultantSnapshot | null;
  };
}

/**
 * Builds a unified context object combining chat history, call outcomes,
 * and KB search results. This is the single source of truth for all AI
 * functions — qualification, follow-up generation, and Vapi call prep.
 */
export async function buildUnifiedContext(
  workspaceId: string,
  leadId: string,
  currentMessage?: string,
  embeddingConfigOverride?: ResolvedEmbeddingConfig,
  options?: {
    enableKnowledgeSearch?: boolean;
    includeInteractionMemory?: boolean;
    includeBusinessAssets?: boolean;
  }
): Promise<UnifiedContext> {
  // Fetch lead, recent messages, call logs, and workspace context in parallel.
  const [
    lead,
    recentMessages,
    callLogs,
    aiConfig,
    workspace,
    businessAssets,
    interactionMemory,
  ] = await Promise.all([
    loadLeadWithOptionalMemory(workspaceId, leadId),
    prisma.message.findMany({
      where: {
        conversation: { workspaceId, leadId },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.callLog.findMany({
      where: {
        leadId,
        status: "COMPLETED",
        lead: { workspaceId },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    embeddingConfigOverride
      ? null
      : prisma.aIConfig.findUnique({ where: { workspaceId } }),
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { metadata: true },
    }),
    options?.includeBusinessAssets === false
      ? Promise.resolve([])
      : listBusinessAssetsSafely(workspaceId),
    options?.includeInteractionMemory
      ? getLeadInteractionMemory({
          workspaceId,
          leadId,
          recentMessageLimit: 24,
          oldestMessageLimit: 4,
          outboundLimit: 6,
          callLimit: 3,
          bookingLimit: 3,
          timelineLimit: 5,
        }).catch((error) => {
          logger.warn("buildUnifiedContext.interactionMemoryFailed", {
            workspaceId,
            leadId,
            error,
          });
          return null;
        })
      : Promise.resolve(null),
  ]);

  if (!lead) throw new Error("Lead not found");
  const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);

  // 1. Build chat history from the most recent messages only.
  const allMessages = [...recentMessages].reverse();

  let embeddingConfig: ResolvedEmbeddingConfig | null = null;
  if (
    options?.enableKnowledgeSearch !== false &&
    architecture.orchestration.useKnowledgeBase &&
    queryRequiresKnowledgeLookup(allMessages, currentMessage)
  ) {
    try {
      embeddingConfig =
        embeddingConfigOverride ||
        (await resolveEmbeddingConfig(workspaceId, aiConfig));
    } catch {
      embeddingConfig = null;
    }
  }

  logger.info("buildUnifiedContext.knowledgeDecision", {
    workspaceId,
    leadId,
    enableKnowledgeSearch: options?.enableKnowledgeSearch !== false,
    knowledgeBaseEnabled: architecture.orchestration.useKnowledgeBase,
    requiresKnowledgeLookup: queryRequiresKnowledgeLookup(
      allMessages,
      currentMessage
    ),
    hasEmbeddingConfig: Boolean(embeddingConfig),
    currentMessageLength: currentMessage?.length || 0,
  });

  const chatHistory: ChatMessage[] = allMessages
    .filter((m) => m.role === "USER" || m.role === "ASSISTANT")
    .map((m) => ({
      role: m.role === "ASSISTANT" ? "assistant" : "user",
      content: truncateContextMessage(m.content, 900),
    }));

  // 2. Build call context summary
  const callContext = callLogs
    .map((call) => {
      const parts: string[] = [];
      parts.push(`[Call ${call.createdAt.toISOString().split("T")[0]}]`);
      if (call.outcome) parts.push(`Outcome: ${call.outcome}`);
      if (call.duration) parts.push(`Duration: ${call.duration}s`);
      if (call.summary) parts.push(`Summary: ${call.summary}`);
      if (call.transcript) {
        // Include a trimmed version of the transcript
        const trimmed =
          call.transcript.length > 500
            ? call.transcript.slice(0, 500) + "..."
            : call.transcript;
        parts.push(`Transcript: ${trimmed}`);
      }
      return parts.join(" | ");
    })
    .join("\n");

  // 3. Search knowledge base for context relevant to the latest message
  let knowledgeContext = "";
  let knowledgeMatches: KnowledgeMatch[] = [];
  if (embeddingConfig && architecture.orchestration.useKnowledgeBase) {
    const query =
      currentMessage ||
      allMessages
        .filter((m) => m.role === "USER")
        .slice(-3)
        .map((m) => m.content)
        .join(" ");

    if (query) {
      try {
        knowledgeMatches = await searchKnowledgeBaseDetailed(
          workspaceId,
          query,
          embeddingConfig,
          { topK: 5 }
        );
        knowledgeContext = formatKnowledgeMatches(knowledgeMatches);
        logger.info("buildUnifiedContext.knowledgeRetrieved", {
          workspaceId,
          leadId,
          query,
          knowledgeMatchCount: knowledgeMatches.length,
          knowledgeMatchTitles: knowledgeMatches.map((match) => match.title),
          knowledgeMatchLabels: knowledgeMatches.map((match) => match.label || null),
        });
      } catch (error) {
        logger.warn("buildUnifiedContext.knowledgeSearchFailed", {
          workspaceId,
          leadId,
          query,
          error,
        });
      }
    }
  }

  // 4. Build lead profile
  const metadata = (lead.metadata || {}) as Record<string, any>;
  const leadProfile = {
    name: lead.name || lead.whatsappName || "Unknown",
    company: lead.company || "Unknown",
    phone: lead.whatsappPhone,
    score: lead.score,
    status: lead.status,
    tags: lead.tags || [],
    email: lead.email || metadata.email || undefined,
    assignedConsultant: lead.assignedConsultant || null,
  };

  const leadMemory = architecture.orchestration.useLeadMemory && lead.memory
    ? {
        summary: lead.memory.summary || "",
        latestUserIntent: lead.memory.latestUserIntent || undefined,
        relationshipStage: lead.memory.relationshipStage || undefined,
        nextBestAction: lead.memory.nextBestAction || undefined,
        openQuestions: lead.memory.openQuestions || [],
        lastInboundAt: lead.memory.lastInboundAt?.toISOString(),
        lastOutboundAt: lead.memory.lastOutboundAt?.toISOString(),
        lastCallAt: lead.memory.lastCallAt?.toISOString(),
        lastCallOutcome: lead.memory.lastCallOutcome || undefined,
      }
    : null;
  const interactionMemoryContext =
    architecture.orchestration.useLeadMemory && interactionMemory
      ? formatLeadInteractionMemoryForPrompt(interactionMemory, {
          recentMessageLimit: 10,
          oldestMessageLimit: 3,
        })
      : "";

  const timezone =
    getWorkspaceBusinessProfile(workspace?.metadata).timezone || "UTC";
  const now = new Date();
  const temporalContext = {
    currentDateTime: formatDateTimeForZone(now, timezone),
    currentDate: formatDateForZone(now, timezone),
    timezone,
    lastInboundAt: architecture.orchestration.useTemporalContext
      ? lead.memory?.lastInboundAt?.toISOString()
      : undefined,
    lastOutboundAt: architecture.orchestration.useTemporalContext
      ? lead.memory?.lastOutboundAt?.toISOString()
      : undefined,
    lastCallAt: architecture.orchestration.useTemporalContext
      ? lead.memory?.lastCallAt?.toISOString()
      : undefined,
    lastCallOutcome: architecture.orchestration.useTemporalContext
      ? lead.memory?.lastCallOutcome || undefined
      : undefined,
    daysSinceLastInbound:
      architecture.orchestration.useTemporalContext && lead.memory?.lastInboundAt
        ? diffInWholeDays(now, lead.memory.lastInboundAt)
        : undefined,
    daysSinceLastOutbound:
      architecture.orchestration.useTemporalContext && lead.memory?.lastOutboundAt
        ? diffInWholeDays(now, lead.memory.lastOutboundAt)
        : undefined,
    daysSinceLastCall:
      architecture.orchestration.useTemporalContext && lead.memory?.lastCallAt
        ? diffInWholeDays(now, lead.memory.lastCallAt)
        : undefined,
  };

  return {
    chatHistory,
    callContext,
    leadMemory,
    interactionMemory: architecture.orchestration.useLeadMemory
      ? interactionMemory
      : null,
    interactionMemoryContext,
    temporalContext,
    businessAssets: architecture.orchestration.useBusinessAssets
      ? businessAssets
      : [],
    knowledgeContext,
    knowledgeMatches,
    leadProfile,
  };
}

async function loadLeadWithOptionalMemory(
  workspaceId: string,
  leadId: string
): Promise<LeadWithOptionalMemory> {
  try {
    return await prisma.lead.findFirst({
      where: { id: leadId, workspaceId },
      include: { memory: true, assignedConsultant: true },
    });
  } catch (error) {
    if (!isMissingTableError(error, "LeadMemory")) {
      throw error;
    }

    logger.warn("buildUnifiedContext.missingLeadMemoryTable", {
      workspaceId,
      leadId,
    });

    const lead = await prisma.lead.findFirst({
      where: { id: leadId, workspaceId },
      select: {
        id: true,
        name: true,
        whatsappName: true,
        company: true,
        whatsappPhone: true,
        score: true,
        status: true,
        tags: true,
        email: true,
        metadata: true,
        assignedConsultant: true,
      },
    });

    return lead ? { ...lead, memory: null } : null;
  }
}

async function listBusinessAssetsSafely(workspaceId: string) {
  try {
    return await prisma.businessAsset.findMany({
      where: {
        workspaceId,
        isActive: true,
        assetType: "IMAGE",
      },
      select: {
        id: true,
        title: true,
        description: true,
        usageGuide: true,
        tags: true,
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    });
  } catch (error) {
    if (!isMissingTableError(error, "BusinessAsset")) {
      throw error;
    }

    logger.warn("buildUnifiedContext.missingBusinessAssetTable", {
      workspaceId,
    });
    return [];
  }
}

function queryRequiresKnowledgeLookup(
  allMessages: Array<{ role: string; content: string }>,
  currentMessage?: string
) {
  if (currentMessage?.trim()) {
    return true;
  }

  return allMessages.some((message) => message.role === "USER");
}

/**
 * Formats the unified context into a single string block
 * that can be injected into any system prompt.
 */
export function formatContextForPrompt(ctx: UnifiedContext): string {
  const sections: string[] = [];

  sections.push(
    `LEAD PROFILE:\n- Name: ${ctx.leadProfile.name}\n- Company: ${ctx.leadProfile.company}\n- Score: ${ctx.leadProfile.score}/100\n- Status: ${ctx.leadProfile.status}${ctx.leadProfile.tags.length > 0 ? `\n- Tags: ${ctx.leadProfile.tags.join(", ")}` : ""}`
  );

  sections.push(
    `ASSIGNED CONSULTANT:\n${formatConsultantForPrompt(ctx.leadProfile.assignedConsultant)}`
  );

  if (ctx.callContext) {
    sections.push(`PREVIOUS CALL OUTCOMES:\n${ctx.callContext}`);
  }

  if (ctx.leadMemory?.summary) {
    const memoryLines = [
      `Summary: ${ctx.leadMemory.summary}`,
      ctx.leadMemory.latestUserIntent
        ? `Latest intent: ${ctx.leadMemory.latestUserIntent}`
        : "",
      ctx.leadMemory.relationshipStage
        ? `Relationship stage: ${ctx.leadMemory.relationshipStage}`
        : "",
      ctx.leadMemory.nextBestAction
        ? `Suggested next step: ${ctx.leadMemory.nextBestAction}`
        : "",
      ctx.leadMemory.openQuestions.length > 0
        ? `Open questions: ${ctx.leadMemory.openQuestions.join(" | ")}`
        : "",
    ].filter(Boolean);

    sections.push(`LEAD MEMORY:\n${memoryLines.join("\n")}`);
  }

  if (ctx.interactionMemoryContext) {
    sections.push(
      `INTERACTION MEMORY:\n${ctx.interactionMemoryContext}\n\nUse this for continuity questions such as what was sent, what was discussed before, previous call outcomes, old preferences, follow-up history, and bookings. Do not ask the lead to repeat information already present here.`
    );
  }

  sections.push(
    `TEMPORAL CONTEXT:\n- Current datetime: ${ctx.temporalContext.currentDateTime}\n- Current date: ${ctx.temporalContext.currentDate}${
      ctx.temporalContext.lastInboundAt
        ? `\n- Last inbound at: ${ctx.temporalContext.lastInboundAt}`
        : ""
    }${
      ctx.temporalContext.lastOutboundAt
        ? `\n- Last outbound at: ${ctx.temporalContext.lastOutboundAt}`
        : ""
    }${
      ctx.temporalContext.lastCallAt
        ? `\n- Last AI call at: ${ctx.temporalContext.lastCallAt}`
        : ""
    }${
      ctx.temporalContext.lastCallOutcome
        ? `\n- Last AI call outcome: ${ctx.temporalContext.lastCallOutcome}`
        : ""
    }${
      ctx.temporalContext.daysSinceLastInbound !== undefined
        ? `\n- Days since last inbound: ${ctx.temporalContext.daysSinceLastInbound}`
        : ""
    }${
      ctx.temporalContext.daysSinceLastOutbound !== undefined
        ? `\n- Days since last outbound: ${ctx.temporalContext.daysSinceLastOutbound}`
        : ""
    }${
      ctx.temporalContext.daysSinceLastCall !== undefined
        ? `\n- Days since last call: ${ctx.temporalContext.daysSinceLastCall}`
        : ""
    }`
  );

  if (ctx.businessAssets.length > 0) {
    sections.push(`AVAILABLE BUSINESS ASSETS:\n${buildAssetCatalogText(ctx.businessAssets)}`);
  }

  if (ctx.knowledgeContext) {
    sections.push(`KNOWLEDGE BASE:\n${ctx.knowledgeContext}`);
  }

  return sections.join("\n\n---\n\n");
}

function diffInWholeDays(now: Date, previous: Date) {
  return Math.max(
    0,
    Math.floor((now.getTime() - previous.getTime()) / (1000 * 60 * 60 * 24))
  );
}

function formatDateTimeForZone(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

function formatDateForZone(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function truncateContextMessage(value: string, maxLength: number) {
  const normalized = String(value || "").replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength).trim()}...`;
}
