import {
  type LeadTimelineEventType,
  Prisma,
} from "@prisma/client";

import { chatCompletion, type ChatMessage, type LLMProvider } from "@/lib/ai/llm";
import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { prisma } from "@/lib/db";
import {
  formatMemoryError,
  MEMORY_REFRESH_FAILED_SOURCE,
  type LeadMemoryRefreshMode,
  truncateMemoryEventText,
} from "@/lib/lead-memory-health";
import { createLogger } from "@/lib/logging";
import { isMissingTableError } from "@/lib/prisma-errors";

const logger = createLogger({ component: "leadMemory" });

type LeadMemoryRecord = {
  summary: string | null;
  latestUserIntent: string | null;
  relationshipStage: string | null;
  nextBestAction: string | null;
  lastInboundAt: Date | null;
  lastOutboundAt: Date | null;
  lastCallAt: Date | null;
  lastCallOutcome: string | null;
  openQuestions: string[];
  extractedFacts: Prisma.JsonValue | null;
} | null;

type LeadWithOptionalMemory = {
  id: string;
  name: string | null;
  whatsappName: string | null;
  company: string | null;
  status: string;
  score: number;
  metadata: Prisma.JsonValue | null;
  updatedAt: Date;
  memory: LeadMemoryRecord;
} | null;

const LEAD_MEMORY_PROMPT = `You are a lead memory updater for a lead follow-up system.

Your job is to compress recent lead activity into durable memory that future agents can use.

Return valid JSON with this shape:
{
  "summary": "short actionable summary",
  "latestUserIntent": "what the lead most recently wants or is asking",
  "relationshipStage": "one short phrase such as new, qualifying, warm, booked, not interested",
  "nextBestAction": "one short phrase describing the next step",
  "openQuestions": ["short unresolved customer questions"],
  "extractedFacts": {
    "budget": "if known",
    "timeline": "if known",
    "needs": ["if known"],
    "objections": ["if known"]
  }
}

Rules:
- Keep the summary under 120 words.
- Prefer facts and concrete next steps over generic commentary.
- Mention timing, objections, and commitments if present.
- If something is unknown, omit it instead of inventing it.
- Return JSON only.`;

type LeadMemorySnapshot = {
  summary: string;
  latestUserIntent?: string;
  relationshipStage?: string;
  nextBestAction?: string;
  openQuestions?: string[];
  extractedFacts?: Record<string, unknown>;
};

export async function recordLeadTimelineEvent(input: {
  workspaceId: string;
  leadId: string;
  type: LeadTimelineEventType;
  summary: string;
  source?: string | null;
  details?: Prisma.InputJsonValue;
  conversationId?: string | null;
  messageId?: string | null;
  outboundMessageId?: string | null;
  callLogId?: string | null;
  bookingId?: string | null;
  occurredAt?: Date;
}) {
  try {
    return await prisma.leadTimelineEvent.create({
      data: {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        type: input.type,
        summary: input.summary,
        source: input.source || null,
        details: input.details,
        conversationId: input.conversationId || null,
        messageId: input.messageId || null,
        outboundMessageId: input.outboundMessageId || null,
        callLogId: input.callLogId || null,
        bookingId: input.bookingId || null,
        occurredAt: input.occurredAt || new Date(),
      },
    });
  } catch (error) {
    if (isMissingTableError(error, "LeadTimelineEvent")) {
      logger.warn("recordLeadTimelineEvent.skippedMissingTable", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        type: input.type,
      });
      return null;
    }

    throw error;
  }
}

export async function refreshLeadMemory(input: {
  workspaceId: string;
  leadId: string;
  mode?: LeadMemoryRefreshMode;
  recordFailureTimeline?: boolean;
}) {
  const mode = input.mode || "light";
  try {
    return await refreshLeadMemoryInternal({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      mode,
    });
  } catch (error) {
    if (input.recordFailureTimeline !== false) {
      await recordMemoryRefreshFailure({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        mode,
        error,
      });
    }
    throw error;
  }
}

async function refreshLeadMemoryInternal(input: {
  workspaceId: string;
  leadId: string;
  mode: LeadMemoryRefreshMode;
}) {
  const mode = input.mode;
  const [lead, recentMessages, recentCalls, latestOutbound, latestBooking, automationState, aiConfig] =
    await Promise.all([
      loadLeadWithOptionalMemory(input.workspaceId, input.leadId),
      prisma.message.findMany({
        where: {
          conversation: {
            workspaceId: input.workspaceId,
            leadId: input.leadId,
          },
        },
        orderBy: { createdAt: "desc" },
        take: 16,
      }),
      prisma.callLog.findMany({
        where: {
          leadId: input.leadId,
          lead: { workspaceId: input.workspaceId },
        },
        orderBy: [{ endedAt: "desc" }, { createdAt: "desc" }],
        take: 4,
      }),
      prisma.outboundMessage.findFirst({
        where: { workspaceId: input.workspaceId, leadId: input.leadId },
        orderBy: [{ sentAt: "desc" }, { createdAt: "desc" }],
      }),
      prisma.booking.findFirst({
        where: { workspaceId: input.workspaceId, leadId: input.leadId },
        orderBy: [{ startTime: "desc" }, { createdAt: "desc" }],
      }),
      prisma.leadAutomationState.findFirst({
        where: { workspaceId: input.workspaceId, leadId: input.leadId },
      }),
      mode === "full"
        ? prisma.aIConfig.findUnique({
            where: { workspaceId: input.workspaceId },
            select: {
              provider: true,
              apiKey: true,
              model: true,
              githubModelsAccessToken: true,
              githubModelsRefreshTokenCiphertext: true,
              githubModelsUserLogin: true,
              githubModelsTokenExpiresAt: true,
              githubModelsRefreshTokenExpiresAt: true,
            },
          })
        : null,
    ]);

  if (!lead) {
    return null;
  }

  const orderedMessages = [...recentMessages].reverse();
  const lastInbound = [...orderedMessages].reverse().find((message) => message.role === "USER");
  const lastCall = recentCalls[0] || null;
  const lastOutboundAt = latestOutbound?.sentAt || latestOutbound?.createdAt || null;
  const lastCallAt = lastCall?.endedAt || lastCall?.createdAt || null;
  const lastInteractionAt = getLatestDate(
    lead.updatedAt,
    lastInbound?.createdAt || null,
    lastOutboundAt,
    lastCallAt
  );

  const fallback = buildFallbackLeadMemory({
    lead,
    latestBooking,
    automationState,
    orderedMessages,
    lastInboundAt: lastInbound?.createdAt || null,
    lastOutboundAt,
    lastCall,
  });

  let generated: LeadMemorySnapshot | null = null;
  const runtimeAiConfig =
    mode === "full" && aiConfig
      ? await resolveChatConfig(input.workspaceId, aiConfig).catch(() => null)
      : null;

  if (mode === "full" && runtimeAiConfig?.apiKey) {
    generated = await generateLeadMemorySnapshot({
      provider: runtimeAiConfig.provider as LLMProvider,
      apiKey: runtimeAiConfig.apiKey,
      model: runtimeAiConfig.model,
      lead,
      orderedMessages,
      recentCalls,
      latestBooking,
      automationState,
    });
  }

  const summary = generated?.summary?.trim() || fallback.summary;
  const latestUserIntent =
    generated?.latestUserIntent?.trim() ||
    extractLatestUserIntent(orderedMessages) ||
    lead.memory?.latestUserIntent ||
    null;
  const relationshipStage =
    generated?.relationshipStage?.trim() ||
    deriveRelationshipStage(lead.status, latestBooking) ||
    lead.memory?.relationshipStage ||
    null;
  const nextBestAction =
    generated?.nextBestAction?.trim() ||
    deriveNextBestAction(lead.status, latestBooking, automationState?.status || null) ||
    lead.memory?.nextBestAction ||
    null;
  const openQuestions = sanitizeQuestions(
    generated?.openQuestions?.length ? generated.openQuestions : extractOpenQuestions(orderedMessages)
  );

  const extractedFacts = mergeExtractedFacts(
    lead.metadata,
    lead.memory?.extractedFacts,
    generated?.extractedFacts,
    latestBooking
      ? {
          latestBookingStart: latestBooking.startTime.toISOString(),
          latestBookingStatus: latestBooking.status,
        }
      : undefined
  );

  try {
    return await prisma.leadMemory.upsert({
      where: { leadId: input.leadId },
      create: {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        summary,
        latestUserIntent,
        relationshipStage,
        nextBestAction,
        lastInboundAt: lastInbound?.createdAt || null,
        lastOutboundAt,
        lastCallAt,
        lastInteractionAt,
        lastCallOutcome: lastCall?.outcome || null,
        lastChannel: detectLastChannel({
          lastInboundAt: lastInbound?.createdAt || null,
          lastOutboundAt,
          lastCallAt,
        }),
        extractedFacts: extractedFacts as Prisma.InputJsonValue,
        openQuestions,
      },
      update: {
        summary,
        latestUserIntent,
        relationshipStage,
        nextBestAction,
        lastInboundAt: lastInbound?.createdAt || null,
        lastOutboundAt,
        lastCallAt,
        lastInteractionAt,
        lastCallOutcome: lastCall?.outcome || null,
        lastChannel: detectLastChannel({
          lastInboundAt: lastInbound?.createdAt || null,
          lastOutboundAt,
          lastCallAt,
        }),
        extractedFacts: extractedFacts as Prisma.InputJsonValue,
        openQuestions,
      },
    });
  } catch (error) {
    if (isMissingTableError(error, "LeadMemory")) {
      logger.warn("refreshLeadMemory.skippedMissingTable", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        mode,
      });
      return null;
    }

    throw error;
  }
}

async function recordMemoryRefreshFailure(input: {
  workspaceId: string;
  leadId: string;
  mode: LeadMemoryRefreshMode;
  error: unknown;
}) {
  const message = truncateMemoryEventText(formatMemoryError(input.error), 180);
  try {
    await recordLeadTimelineEvent({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      type: "NOTE_ADDED",
      source: MEMORY_REFRESH_FAILED_SOURCE,
      summary: `Lead memory ${input.mode} refresh failed: ${message}.`,
      details: {
        mode: input.mode,
        error: message,
      },
    });
  } catch (timelineError) {
    logger.warn("refreshLeadMemory.failureTimelineSkipped", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      mode: input.mode,
      error: timelineError,
    });
  }
}

async function loadLeadWithOptionalMemory(
  workspaceId: string,
  leadId: string
): Promise<LeadWithOptionalMemory> {
  try {
    return await prisma.lead.findFirst({
      where: { id: leadId, workspaceId },
      include: { memory: true },
    });
  } catch (error) {
    if (!isMissingTableError(error, "LeadMemory")) {
      throw error;
    }

    logger.warn("loadLeadWithOptionalMemory.missingTableFallback", {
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
        status: true,
        score: true,
        metadata: true,
        updatedAt: true,
      },
    });

    return lead ? { ...lead, memory: null } : null;
  }
}

async function generateLeadMemorySnapshot(input: {
  provider: LLMProvider;
  apiKey: string;
  model: string;
  lead: {
    name: string | null;
    whatsappName: string | null;
    company: string | null;
    status: string;
    score: number;
    metadata: Prisma.JsonValue | null;
  };
  orderedMessages: Array<{
    role: string;
    content: string;
    createdAt: Date;
  }>;
  recentCalls: Array<{
    createdAt: Date;
    endedAt: Date | null;
    outcome: string | null;
    summary: string | null;
    transcript: string | null;
  }>;
  latestBooking: {
    startTime: Date;
    status: string;
    meetingLink: string | null;
  } | null;
  automationState: {
    status: string;
    currentStepKey: string | null;
    nextActionAt: Date | null;
  } | null;
}) {
  const messageLines = input.orderedMessages
    .slice(-10)
    .map(
      (message) =>
        `[${message.createdAt.toISOString()}] ${message.role}: ${message.content}`
    )
    .join("\n");

  const callLines = input.recentCalls
    .slice(0, 3)
    .map((call) => {
      const parts = [`[${(call.endedAt || call.createdAt).toISOString()}]`];
      if (call.outcome) parts.push(`Outcome: ${call.outcome}`);
      if (call.summary) parts.push(`Summary: ${call.summary}`);
      if (call.transcript) {
        parts.push(`Transcript: ${truncate(call.transcript, 400)}`);
      }
      return parts.join(" | ");
    })
    .join("\n");

  const userContent = [
    `Lead name: ${input.lead.name || input.lead.whatsappName || "Unknown"}`,
    `Company: ${input.lead.company || "Unknown"}`,
    `Lead status: ${input.lead.status}`,
    `Lead score: ${input.lead.score}`,
    `Known metadata: ${safeJsonStringify(input.lead.metadata)}`,
    input.automationState
      ? `Automation state: ${input.automationState.status}, current step: ${input.automationState.currentStepKey || "none"}, next action at: ${input.automationState.nextActionAt?.toISOString() || "none"}`
      : "Automation state: none",
    input.latestBooking
      ? `Latest booking: ${input.latestBooking.status} at ${input.latestBooking.startTime.toISOString()}`
      : "Latest booking: none",
    "",
    "Recent messages:",
    messageLines || "No recent messages",
    "",
    "Recent calls:",
    callLines || "No recent calls",
  ].join("\n");

  const messages: ChatMessage[] = [
    { role: "system", content: LEAD_MEMORY_PROMPT },
    { role: "user", content: userContent },
  ];

  try {
    const response = await chatCompletion(
      input.provider,
      input.apiKey,
      input.model,
      messages,
      0.2
    );
    return parseLeadMemorySnapshot(response.content);
  } catch {
    return null;
  }
}

function parseLeadMemorySnapshot(content: string) {
  try {
    let jsonText = content.trim();
    const fenced = jsonText.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      jsonText = fenced[1].trim();
    }

    const parsed = JSON.parse(jsonText) as LeadMemorySnapshot;
    if (!parsed || typeof parsed.summary !== "string") {
      return null;
    }

    return {
      summary: parsed.summary,
      latestUserIntent:
        typeof parsed.latestUserIntent === "string"
          ? parsed.latestUserIntent
          : undefined,
      relationshipStage:
        typeof parsed.relationshipStage === "string"
          ? parsed.relationshipStage
          : undefined,
      nextBestAction:
        typeof parsed.nextBestAction === "string"
          ? parsed.nextBestAction
          : undefined,
      openQuestions: Array.isArray(parsed.openQuestions)
        ? parsed.openQuestions.map((item) => String(item))
        : undefined,
      extractedFacts:
        parsed.extractedFacts &&
        typeof parsed.extractedFacts === "object" &&
        !Array.isArray(parsed.extractedFacts)
          ? parsed.extractedFacts
          : undefined,
    };
  } catch {
    return null;
  }
}

function buildFallbackLeadMemory(input: {
  lead: {
    status: string;
    score: number;
    name: string | null;
    whatsappName: string | null;
    company: string | null;
  };
  latestBooking: {
    startTime: Date;
    status: string;
  } | null;
  automationState: {
    status: string;
    nextActionAt: Date | null;
  } | null;
  orderedMessages: Array<{
    role: string;
    content: string;
  }>;
  lastInboundAt: Date | null;
  lastOutboundAt: Date | null;
  lastCall: {
    outcome: string | null;
    summary: string | null;
    endedAt: Date | null;
    createdAt: Date;
  } | null;
}) {
  const lastUserMessage = [...input.orderedMessages]
    .reverse()
    .find((message) => message.role === "USER");

  const parts = [
    `${input.lead.name || input.lead.whatsappName || "Lead"} is currently ${input.lead.status.toLowerCase()} with a score of ${input.lead.score}.`,
  ];

  if (lastUserMessage) {
    parts.push(`Latest inbound message: "${truncate(lastUserMessage.content, 180)}".`);
  }

  if (input.lastCall?.summary) {
    parts.push(`Latest call summary: ${truncate(input.lastCall.summary, 180)}.`);
  } else if (input.lastCall?.outcome) {
    parts.push(`Latest call outcome: ${input.lastCall.outcome}.`);
  }

  if (input.latestBooking) {
    parts.push(
      `Latest booking is ${input.latestBooking.status.toLowerCase()} for ${input.latestBooking.startTime.toISOString()}.`
    );
  }

  if (input.automationState?.status) {
    parts.push(`Automation is ${input.automationState.status.toLowerCase()}.`);
  }

  if (input.automationState?.nextActionAt) {
    parts.push(`Next scheduled action is at ${input.automationState.nextActionAt.toISOString()}.`);
  }

  if (input.lastInboundAt && input.lastOutboundAt) {
    parts.push(
      input.lastInboundAt > input.lastOutboundAt
        ? "The lead has replied more recently than the system."
        : "The system has contacted the lead more recently than the lead replied."
    );
  }

  return {
    summary: parts.join(" "),
  };
}

function extractLatestUserIntent(
  orderedMessages: Array<{ role: string; content: string }>
) {
  const lastUserMessage = [...orderedMessages]
    .reverse()
    .find((message) => message.role === "USER");

  return lastUserMessage ? truncate(lastUserMessage.content, 180) : null;
}

function extractOpenQuestions(
  orderedMessages: Array<{ role: string; content: string }>
) {
  const questions = [...orderedMessages]
    .reverse()
    .filter((message) => message.role === "USER" && message.content.includes("?"))
    .slice(0, 3)
    .map((message) => truncate(message.content.trim(), 180));

  return sanitizeQuestions(questions);
}

function sanitizeQuestions(questions: string[]) {
  return Array.from(
    new Set(questions.map((question) => question.trim()).filter(Boolean))
  ).slice(0, 5);
}

function deriveRelationshipStage(
  leadStatus: string,
  latestBooking: { status: string } | null
) {
  if (latestBooking?.status === "CONFIRMED") return "booked";

  switch (leadStatus) {
    case "NEW":
      return "new";
    case "QUALIFYING":
      return "qualifying";
    case "QUALIFIED":
      return "qualified";
    case "INTERESTED":
      return "warm";
    case "NOT_INTERESTED":
      return "not interested";
    case "BOOKED":
      return "booked";
    case "CONVERTED":
      return "converted";
    case "LOST":
      return "lost";
    default:
      return "active";
  }
}

function deriveNextBestAction(
  leadStatus: string,
  latestBooking: { status: string } | null,
  automationStatus: string | null
) {
  if (latestBooking?.status === "CONFIRMED" || leadStatus === "BOOKED") {
    return "prepare for booked meeting";
  }
  if (leadStatus === "NOT_INTERESTED" || leadStatus === "LOST") {
    return "stop automation and keep record";
  }
  if (automationStatus === "HANDOFF_REQUIRED") {
    return "human follow-up required";
  }
  if (leadStatus === "QUALIFIED" || leadStatus === "INTERESTED") {
    return "book a call or send targeted follow-up";
  }
  return "continue qualification";
}

function detectLastChannel(input: {
  lastInboundAt: Date | null;
  lastOutboundAt: Date | null;
  lastCallAt: Date | null;
}) {
  const latest = getLatestDate(
    input.lastInboundAt,
    input.lastOutboundAt,
    input.lastCallAt
  );

  if (!latest) return null;
  if (input.lastCallAt && latest.getTime() === input.lastCallAt.getTime()) {
    return "AI_CALL";
  }
  return "WHATSAPP";
}

function getLatestDate(...dates: Array<Date | null | undefined>) {
  const validDates = dates.filter((date): date is Date => Boolean(date));
  if (validDates.length === 0) {
    return null;
  }

  return validDates.reduce((latest, date) =>
    date.getTime() > latest.getTime() ? date : latest
  );
}

function mergeExtractedFacts(
  leadMetadata: Prisma.JsonValue | null,
  existingFacts: Prisma.JsonValue | null | undefined,
  generatedFacts: Record<string, unknown> | undefined,
  runtimeFacts?: Record<string, unknown>
) {
  const merged: Record<string, unknown> = {};

  if (leadMetadata && isJsonObject(leadMetadata)) {
    Object.assign(merged, leadMetadata);
  }

  if (existingFacts && isJsonObject(existingFacts)) {
    Object.assign(merged, existingFacts);
  }

  if (generatedFacts) {
    Object.assign(merged, generatedFacts);
  }

  if (runtimeFacts) {
    Object.assign(merged, runtimeFacts);
  }

  return merged;
}

function isJsonObject(value: Prisma.JsonValue): value is Prisma.JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeJsonStringify(value: Prisma.JsonValue | null) {
  try {
    return value == null ? "null" : JSON.stringify(value);
  } catch {
    return "null";
  }
}

function truncate(value: string, maxLength: number) {
  return value.length > maxLength
    ? `${value.slice(0, Math.max(0, maxLength - 3))}...`
    : value;
}
