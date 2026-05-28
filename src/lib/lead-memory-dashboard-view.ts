import { buildPriyaMemorySessionKeyFromEnv } from "@/lib/ai/priya-memory";
import { prisma } from "@/lib/db";
import {
  MEMORY_FAILURE_SOURCES,
  MEMORY_REBUILD_FAILED_SOURCE,
  MEMORY_REBUILD_SOURCE,
  MEMORY_REFRESH_FAILED_SOURCE,
} from "@/lib/lead-memory-health";
import {
  getLeadInteractionMemory,
  type InteractionMemoryBooking,
  type InteractionMemoryCall,
  type InteractionMemoryMessage,
  type InteractionMemoryOutbound,
  type InteractionMemoryTimelineEvent,
  type LeadInteractionMemory,
} from "@/lib/lead-interaction-memory";

export type LeadMemoryDashboardView = {
  session: {
    key: string;
    scope: "workspace_phone";
    workspaceScoped: true;
    rawPhoneInSessionKey: false;
  };
  refresh: {
    state: "READY" | "MISSING" | "STALE" | "FAILED";
    lastRefreshedAt: string | null;
    lastInteractionAt: string | null;
    latestActivityAt: string | null;
    rebuildModes: ["light", "full"];
    lastFailure: {
      summary: string;
      source: string | null;
      occurredAt: string;
    } | null;
  };
  durable: {
    summary: string | null;
    latestUserIntent: string | null;
    relationshipStage: string | null;
    nextBestAction: string | null;
    lastChannel: string | null;
    lastCallOutcome: string | null;
    openQuestions: string[];
    knownPreferences: Array<{ key: string; value: string }>;
  };
  handoffBrief: {
    summary: string;
    assignedConsultant: LeadInteractionMemory["lead"]["assignedConsultant"];
    lastAssistantAction: LeadInteractionMemory["lastAssistantAction"];
    nextSuggestedAction: string | null;
    openQuestions: string[];
  };
  activity: {
    totals: LeadInteractionMemory["totals"];
    recentMessages: InteractionMemoryMessage[];
    outboundMessages: InteractionMemoryOutbound[];
    callLogs: InteractionMemoryCall[];
    bookings: InteractionMemoryBooking[];
    timelineEvents: InteractionMemoryTimelineEvent[];
  };
};

export async function getLeadMemoryDashboardView(input: {
  workspaceId: string;
  leadId: string;
  conversationId?: string | null;
}): Promise<LeadMemoryDashboardView> {
  const [memory, lastFailure] = await Promise.all([
    getLeadInteractionMemory({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId || null,
      recentMessageLimit: 14,
      oldestMessageLimit: 4,
      outboundLimit: 6,
      callLimit: 4,
      bookingLimit: 4,
      timelineLimit: 8,
    }),
    prisma.leadTimelineEvent.findFirst({
      where: {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        type: "NOTE_ADDED",
        source: { in: [...MEMORY_FAILURE_SOURCES] },
      },
      orderBy: { occurredAt: "desc" },
      select: {
        summary: true,
        source: true,
        occurredAt: true,
      },
    }).catch(() => null),
  ]);

  const sessionKey = buildPriyaMemorySessionKeyFromEnv({
    workspaceId: input.workspaceId,
    phone: memory.lead.phone,
  });
  const latestActivityAt = findLatestActivityAt(memory);
  const lastRefreshedAt = memory.durableMemory?.updatedAt || null;

  return {
    session: {
      key: sessionKey,
      scope: "workspace_phone",
      workspaceScoped: true,
      rawPhoneInSessionKey: false,
    },
    refresh: {
      state: deriveRefreshState(
        lastRefreshedAt,
        latestActivityAt,
        lastFailure?.occurredAt?.toISOString() || null
      ),
      lastRefreshedAt,
      lastInteractionAt: memory.durableMemory?.lastInteractionAt || null,
      latestActivityAt,
      rebuildModes: ["light", "full"],
      lastFailure: lastFailure
        ? {
            summary: lastFailure.summary,
            source: lastFailure.source,
            occurredAt: lastFailure.occurredAt.toISOString(),
          }
        : null,
    },
    durable: {
      summary: memory.durableMemory?.summary || null,
      latestUserIntent: memory.durableMemory?.latestUserIntent || null,
      relationshipStage: memory.durableMemory?.relationshipStage || null,
      nextBestAction: memory.durableMemory?.nextBestAction || null,
      lastChannel: memory.durableMemory?.lastChannel || null,
      lastCallOutcome: memory.durableMemory?.lastCallOutcome || null,
      openQuestions: memory.durableMemory?.openQuestions || [],
      knownPreferences: flattenKnownPreferences(
        memory.durableMemory?.extractedFacts || null
      ),
    },
    handoffBrief: {
      summary:
        memory.durableMemory?.summary ||
        memory.recentMessages.at(-1)?.content ||
        "No lead memory has been built yet.",
      assignedConsultant: memory.lead.assignedConsultant,
      lastAssistantAction: memory.lastAssistantAction,
      nextSuggestedAction: memory.durableMemory?.nextBestAction || null,
      openQuestions: memory.durableMemory?.openQuestions || [],
    },
    activity: {
      totals: memory.totals,
      recentMessages: memory.recentMessages.slice(-8),
      outboundMessages: memory.outboundMessages.slice(0, 5),
      callLogs: memory.callLogs.slice(0, 4),
      bookings: memory.bookings.slice(0, 4),
      timelineEvents: memory.timelineEvents.slice(0, 6),
    },
  };
}

function deriveRefreshState(
  lastRefreshedAt: string | null,
  latestActivityAt: string | null,
  lastFailureAt: string | null
): LeadMemoryDashboardView["refresh"]["state"] {
  if (
    lastFailureAt &&
    (!lastRefreshedAt || Date.parse(lastFailureAt) > Date.parse(lastRefreshedAt))
  ) {
    return "FAILED";
  }
  if (!lastRefreshedAt) {
    return "MISSING";
  }
  if (latestActivityAt && Date.parse(latestActivityAt) > Date.parse(lastRefreshedAt)) {
    return "STALE";
  }
  return "READY";
}

function findLatestActivityAt(memory: LeadInteractionMemory) {
  const memoryOperationSources = new Set([
    MEMORY_REBUILD_SOURCE,
    MEMORY_REBUILD_FAILED_SOURCE,
    MEMORY_REFRESH_FAILED_SOURCE,
  ]);
  const dates = [
    ...memory.recentMessages.map((message) => message.createdAt),
    ...memory.outboundMessages.map((message) => message.sentAt || message.createdAt),
    ...memory.callLogs.map((call) => call.endedAt || call.createdAt),
    ...memory.timelineEvents
      .filter((event) => !event.source || !memoryOperationSources.has(event.source))
      .map((event) => event.occurredAt),
  ]
    .map((value) => Date.parse(value))
    .filter(Number.isFinite);

  if (dates.length === 0) {
    return null;
  }

  return new Date(Math.max(...dates)).toISOString();
}

function flattenKnownPreferences(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return [];
  }

  const entries: Array<{ key: string; value: string }> = [];
  for (const [key, entry] of Object.entries(value)) {
    const formatted = formatPreferenceValue(entry);
    if (formatted) {
      entries.push({ key, value: formatted });
    }
  }

  return entries.slice(0, 12);
}

function formatPreferenceValue(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    const items = value
      .map(formatPreferenceValue)
      .filter((item): item is string => Boolean(item));
    return items.length > 0 ? items.join(", ") : null;
  }
  if (value && typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return null;
    }
  }
  return null;
}
