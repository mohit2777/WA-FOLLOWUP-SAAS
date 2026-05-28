import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { redactSensitiveText } from "@/lib/redaction";

export type LeadInteractionMemory = {
  lead: {
    id: string;
    name: string;
    phone: string;
    status: string;
    score: number;
    assignedConsultant: {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      title: string | null;
    } | null;
  };
  totals: {
    messageCount: number;
    outboundMessageCount: number;
    callCount: number;
    bookingCount: number;
  };
  durableMemory: {
    summary: string | null;
    latestUserIntent: string | null;
    relationshipStage: string | null;
    nextBestAction: string | null;
    lastInboundAt: string | null;
    lastOutboundAt: string | null;
    lastCallAt: string | null;
    lastCallOutcome: string | null;
    lastChannel: string | null;
    lastInteractionAt: string | null;
    updatedAt: string;
    openQuestions: string[];
    extractedFacts: Prisma.JsonValue | null;
  } | null;
  lastAssistantAction: {
    kind: "image_sent" | "text_sent" | "unknown";
    description: string;
    at: string | null;
    content: string | null;
    assetId: string | null;
    assetTitle: string | null;
    source: string | null;
  } | null;
  oldestMessages: InteractionMemoryMessage[];
  recentMessages: InteractionMemoryMessage[];
  outboundMessages: InteractionMemoryOutbound[];
  callLogs: InteractionMemoryCall[];
  bookings: InteractionMemoryBooking[];
  timelineEvents: InteractionMemoryTimelineEvent[];
};

export type InteractionMemoryMessage = {
  id: string;
  channel: string;
  role: string;
  content: string;
  createdAt: string;
  metadata: {
    source: string | null;
    mediaType: string | null;
    assetId: string | null;
    assetTitle: string | null;
    sendMode: string | null;
  };
};

export type InteractionMemoryOutbound = {
  id: string;
  channel: string;
  sendMode: string;
  status: string;
  content: string;
  createdAt: string;
  sentAt: string | null;
  templateName: string | null;
  mediaType: string | null;
  assetTitle: string | null;
};

export type InteractionMemoryCall = {
  id: string;
  providerCallId: string;
  status: string;
  outcome: string | null;
  duration: number | null;
  createdAt: string;
  endedAt: string | null;
  summary: string | null;
  transcriptExcerpt: string | null;
};

export type InteractionMemoryBooking = {
  id: string;
  title: string;
  status: string;
  source: string;
  startTime: string;
  endTime: string;
  meetingLink: string | null;
  notes: string | null;
};

export type InteractionMemoryTimelineEvent = {
  id: string;
  type: string;
  source: string | null;
  summary: string;
  occurredAt: string;
};

export async function getLeadInteractionMemory(input: {
  workspaceId: string;
  leadId: string;
  conversationId?: string | null;
  recentMessageLimit?: number;
  oldestMessageLimit?: number;
  outboundLimit?: number;
  callLimit?: number;
  bookingLimit?: number;
  timelineLimit?: number;
}): Promise<LeadInteractionMemory> {
  const recentMessageLimit = clampLimit(input.recentMessageLimit, 40, 120);
  const oldestMessageLimit = clampLimit(input.oldestMessageLimit, 8, 30);
  const outboundLimit = clampLimit(input.outboundLimit, 12, 50);
  const callLimit = clampLimit(input.callLimit, 5, 20);
  const bookingLimit = clampLimit(input.bookingLimit, 5, 20);
  const timelineLimit = clampLimit(input.timelineLimit, 12, 50);

  const conversationWhere = input.conversationId
    ? { id: input.conversationId, workspaceId: input.workspaceId, leadId: input.leadId }
    : { workspaceId: input.workspaceId, leadId: input.leadId };

  const [
    lead,
    messageCount,
    outboundMessageCount,
    callCount,
    bookingCount,
    newestMessages,
    oldestMessages,
    outboundMessages,
    callLogs,
    bookings,
    timelineEvents,
  ] = await Promise.all([
    prisma.lead.findFirst({
      where: { id: input.leadId, workspaceId: input.workspaceId },
      select: {
        id: true,
        name: true,
        whatsappName: true,
        whatsappPhone: true,
        status: true,
        score: true,
        assignedConsultant: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            title: true,
          },
        },
        memory: {
          select: {
            summary: true,
            latestUserIntent: true,
            relationshipStage: true,
            nextBestAction: true,
            lastInboundAt: true,
            lastOutboundAt: true,
            lastCallAt: true,
            lastCallOutcome: true,
            lastChannel: true,
            lastInteractionAt: true,
            updatedAt: true,
            openQuestions: true,
            extractedFacts: true,
          },
        },
      },
    }),
    prisma.message.count({
      where: { conversation: conversationWhere },
    }),
    prisma.outboundMessage.count({
      where: { workspaceId: input.workspaceId, leadId: input.leadId },
    }),
    prisma.callLog.count({
      where: {
        leadId: input.leadId,
        lead: { workspaceId: input.workspaceId },
      },
    }),
    prisma.booking.count({
      where: { workspaceId: input.workspaceId, leadId: input.leadId },
    }),
    prisma.message.findMany({
      where: { conversation: conversationWhere },
      select: {
        id: true,
        role: true,
        content: true,
        metadata: true,
        createdAt: true,
        conversation: {
          select: {
            channel: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: recentMessageLimit,
    }),
    prisma.message.findMany({
      where: { conversation: conversationWhere },
      select: {
        id: true,
        role: true,
        content: true,
        metadata: true,
        createdAt: true,
        conversation: {
          select: {
            channel: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
      take: oldestMessageLimit,
    }),
    prisma.outboundMessage.findMany({
      where: { workspaceId: input.workspaceId, leadId: input.leadId },
      select: {
        id: true,
        channel: true,
        sendMode: true,
        status: true,
        content: true,
        variableData: true,
        templateName: true,
        sentAt: true,
        createdAt: true,
      },
      orderBy: [{ sentAt: "desc" }, { createdAt: "desc" }],
      take: outboundLimit,
    }),
    prisma.callLog.findMany({
      where: {
        leadId: input.leadId,
        lead: { workspaceId: input.workspaceId },
      },
      select: {
        id: true,
        providerCallId: true,
        status: true,
        outcome: true,
        duration: true,
        transcript: true,
        summary: true,
        createdAt: true,
        endedAt: true,
      },
      orderBy: [{ endedAt: "desc" }, { createdAt: "desc" }],
      take: callLimit,
    }),
    prisma.booking.findMany({
      where: { workspaceId: input.workspaceId, leadId: input.leadId },
      select: {
        id: true,
        title: true,
        status: true,
        source: true,
        startTime: true,
        endTime: true,
        meetingLink: true,
        notes: true,
      },
      orderBy: [{ startTime: "desc" }, { createdAt: "desc" }],
      take: bookingLimit,
    }),
    prisma.leadTimelineEvent.findMany({
      where: { workspaceId: input.workspaceId, leadId: input.leadId },
      select: {
        id: true,
        type: true,
        source: true,
        summary: true,
        occurredAt: true,
      },
      orderBy: { occurredAt: "desc" },
      take: timelineLimit,
    }),
  ]);

  if (!lead) {
    throw new Error("Lead not found");
  }

  const normalizedNewestMessages = newestMessages.map(normalizeMessage);
  const normalizedOldestMessages = oldestMessages.map(normalizeMessage);
  const recentMessagesChronological = [...normalizedNewestMessages].reverse();

  return {
    lead: {
      id: lead.id,
      name: lead.name || lead.whatsappName || "Unknown",
      phone: lead.whatsappPhone,
      status: lead.status,
      score: lead.score,
      assignedConsultant: lead.assignedConsultant,
    },
    totals: {
      messageCount,
      outboundMessageCount,
      callCount,
      bookingCount,
    },
    durableMemory: lead.memory
      ? {
          summary: lead.memory.summary,
          latestUserIntent: lead.memory.latestUserIntent,
          relationshipStage: lead.memory.relationshipStage,
          nextBestAction: lead.memory.nextBestAction,
          lastInboundAt: lead.memory.lastInboundAt?.toISOString() || null,
          lastOutboundAt: lead.memory.lastOutboundAt?.toISOString() || null,
          lastCallAt: lead.memory.lastCallAt?.toISOString() || null,
          lastCallOutcome: lead.memory.lastCallOutcome,
          lastChannel: lead.memory.lastChannel,
          lastInteractionAt: lead.memory.lastInteractionAt?.toISOString() || null,
          updatedAt: lead.memory.updatedAt.toISOString(),
          openQuestions: lead.memory.openQuestions || [],
          extractedFacts: lead.memory.extractedFacts,
        }
      : null,
    lastAssistantAction: buildLastAssistantAction(normalizedNewestMessages),
    oldestMessages: dedupeMessages(normalizedOldestMessages, recentMessagesChronological),
    recentMessages: recentMessagesChronological,
    outboundMessages: outboundMessages.map(normalizeOutboundMessage),
    callLogs: callLogs.map(normalizeCallLog),
    bookings: bookings.map((booking) => ({
      id: booking.id,
      title: redactSensitiveText(booking.title),
      status: booking.status,
      source: booking.source,
      startTime: booking.startTime.toISOString(),
      endTime: booking.endTime.toISOString(),
      meetingLink: booking.meetingLink,
      notes: booking.notes ? redactSensitiveText(booking.notes) : null,
    })),
    timelineEvents: timelineEvents.map((event) => ({
      id: event.id,
      type: event.type,
      source: event.source,
      summary: redactSensitiveText(event.summary),
      occurredAt: event.occurredAt.toISOString(),
    })),
  };
}

export function formatLeadInteractionMemoryForPrompt(
  memory: LeadInteractionMemory,
  options?: {
    recentMessageLimit?: number;
    oldestMessageLimit?: number;
  }
) {
  const sections: string[] = [];
  sections.push(
    [
      `Lead: ${memory.lead.name} (${memory.lead.status}, score ${memory.lead.score}/100)`,
      `Stored activity: ${memory.totals.messageCount} WhatsApp messages, ${memory.totals.outboundMessageCount} outbound/follow-up records, ${memory.totals.callCount} AI calls, ${memory.totals.bookingCount} bookings.`,
    ].join("\n")
  );

  if (memory.lead.assignedConsultant) {
    sections.push(
      [
        "Assigned consultant:",
        `Name: ${memory.lead.assignedConsultant.name}`,
        memory.lead.assignedConsultant.title
          ? `Role: ${memory.lead.assignedConsultant.title}`
          : "",
        memory.lead.assignedConsultant.phone
          ? `Phone: ${memory.lead.assignedConsultant.phone}`
          : "",
        memory.lead.assignedConsultant.email
          ? `Email: ${memory.lead.assignedConsultant.email}`
          : "",
      ]
        .filter(Boolean)
        .join("\n")
    );
  }

  if (memory.lastAssistantAction) {
    sections.push(
      `Last assistant action:\n${formatLastAssistantAction(memory.lastAssistantAction)}`
    );
  }

  if (memory.durableMemory?.summary) {
    const durableLines = [
      `Summary: ${redactSensitiveText(memory.durableMemory.summary)}`,
      memory.durableMemory.latestUserIntent
        ? `Latest user intent: ${redactSensitiveText(memory.durableMemory.latestUserIntent)}`
        : "",
      memory.durableMemory.relationshipStage
        ? `Relationship stage: ${redactSensitiveText(memory.durableMemory.relationshipStage)}`
        : "",
      memory.durableMemory.nextBestAction
        ? `Next best action: ${redactSensitiveText(memory.durableMemory.nextBestAction)}`
        : "",
      memory.durableMemory.openQuestions.length > 0
        ? `Open questions: ${memory.durableMemory.openQuestions.map(redactSensitiveText).join(" | ")}`
        : "",
    ].filter(Boolean);
    sections.push(`Durable lead memory:\n${durableLines.join("\n")}`);
  }

  const oldestLimit = options?.oldestMessageLimit ?? 6;
  const recentLimit = options?.recentMessageLimit ?? 14;
  if (memory.oldestMessages.length > 0) {
    sections.push(
      `Oldest stored messages:\n${memory.oldestMessages
        .slice(0, oldestLimit)
        .map(formatMessageLine)
        .join("\n")}`
    );
  }

  if (memory.recentMessages.length > 0) {
    sections.push(
      `Recent WhatsApp transcript:\n${memory.recentMessages
        .slice(-recentLimit)
        .map(formatMessageLine)
        .join("\n")}`
    );
  }

  if (memory.outboundMessages.length > 0) {
    sections.push(
      `Recent outbound/follow-up sends:\n${memory.outboundMessages
        .slice(0, 8)
        .map(formatOutboundLine)
        .join("\n")}`
    );
  }

  if (memory.callLogs.length > 0) {
    sections.push(
      `Previous AI call context:\n${memory.callLogs
        .slice(0, 5)
        .map(formatCallLine)
        .join("\n")}`
    );
  }

  if (memory.bookings.length > 0) {
    sections.push(
      `Bookings:\n${memory.bookings
        .slice(0, 5)
        .map(formatBookingLine)
        .join("\n")}`
    );
  }

  if (memory.timelineEvents.length > 0) {
    sections.push(
      `Recent system timeline:\n${memory.timelineEvents
        .slice(0, 8)
        .map((event) => `[${event.occurredAt}] ${event.type}: ${event.summary}`)
        .join("\n")}`
    );
  }

  return sections.join("\n\n");
}

function normalizeMessage(message: {
  id: string;
  role: string;
  content: string;
  metadata: Prisma.JsonValue | null;
  createdAt: Date;
  conversation: {
    channel: string;
  };
}): InteractionMemoryMessage {
  const metadata = asRecord(message.metadata);
  return {
    id: message.id,
    channel: message.conversation.channel,
    role: message.role,
    content: redactSensitiveText(truncate(message.content, 900)),
    createdAt: message.createdAt.toISOString(),
    metadata: {
      source: readString(metadata, "source"),
      mediaType: readString(metadata, "mediaType"),
      assetId: readString(metadata, "assetId"),
      assetTitle: readString(metadata, "assetTitle"),
      sendMode: readString(metadata, "sendMode"),
    },
  };
}

function normalizeOutboundMessage(message: {
  id: string;
  channel: string;
  sendMode: string;
  status: string;
  content: string;
  variableData: Prisma.JsonValue | null;
  templateName: string | null;
  sentAt: Date | null;
  createdAt: Date;
}): InteractionMemoryOutbound {
  const variableData = asRecord(message.variableData);
  return {
    id: message.id,
    channel: message.channel,
    sendMode: message.sendMode,
    status: message.status,
    content: redactSensitiveText(truncate(message.content, 900)),
    createdAt: message.createdAt.toISOString(),
    sentAt: message.sentAt?.toISOString() || null,
    templateName: message.templateName,
    mediaType: readString(variableData, "mediaType"),
    assetTitle: readString(variableData, "assetTitle"),
  };
}

function normalizeCallLog(call: {
  id: string;
  providerCallId: string;
  status: string;
  outcome: string | null;
  duration: number | null;
  transcript: string | null;
  summary: string | null;
  createdAt: Date;
  endedAt: Date | null;
}): InteractionMemoryCall {
  return {
    id: call.id,
    providerCallId: call.providerCallId,
    status: call.status,
    outcome: call.outcome,
    duration: call.duration,
    createdAt: call.createdAt.toISOString(),
    endedAt: call.endedAt?.toISOString() || null,
    summary: call.summary ? redactSensitiveText(truncate(call.summary, 900)) : null,
    transcriptExcerpt: call.transcript
      ? redactSensitiveText(truncate(call.transcript, 1200))
      : null,
  };
}

function buildLastAssistantAction(
  newestMessages: InteractionMemoryMessage[]
): LeadInteractionMemory["lastAssistantAction"] {
  const latestAssistant = newestMessages.find(
    (message) => message.role === "ASSISTANT"
  );
  const latestMedia = newestMessages.find(
    (message) =>
      message.role === "ASSISTANT" && message.metadata.mediaType === "image"
  );

  if (!latestAssistant && !latestMedia) {
    return null;
  }

  if (
    latestMedia &&
    (!latestAssistant ||
      latestAssistant.id === latestMedia.id ||
      latestAssistant.metadata.assetId === latestMedia.metadata.assetId ||
      /\b(sent|shared|logo|image|photo|brochure|picture)\b/i.test(
        latestAssistant.content
      ))
  ) {
    const assetTitle =
      latestMedia.metadata.assetTitle ||
      latestAssistant?.metadata.assetTitle ||
      latestMedia.content ||
      null;
    return {
      kind: "image_sent",
      description: assetTitle
        ? `Sent image asset "${assetTitle}".`
        : "Sent an image asset.",
      at: latestMedia.createdAt,
      content: latestMedia.content,
      assetId: latestMedia.metadata.assetId || latestAssistant?.metadata.assetId || null,
      assetTitle,
      source: latestMedia.metadata.source || latestAssistant?.metadata.source || null,
    };
  }

  if (latestAssistant) {
    return {
      kind: "text_sent",
      description: `Sent text reply: "${truncate(latestAssistant.content, 220)}"`,
      at: latestAssistant.createdAt,
      content: latestAssistant.content,
      assetId: latestAssistant.metadata.assetId,
      assetTitle: latestAssistant.metadata.assetTitle,
      source: latestAssistant.metadata.source,
    };
  }

  return {
    kind: "unknown",
    description: "No assistant action could be identified.",
    at: null,
    content: null,
    assetId: null,
    assetTitle: null,
    source: null,
  };
}

function dedupeMessages(
  oldestMessages: InteractionMemoryMessage[],
  recentMessages: InteractionMemoryMessage[]
) {
  const recentIds = new Set(recentMessages.map((message) => message.id));
  return oldestMessages.filter((message) => !recentIds.has(message.id));
}

function formatLastAssistantAction(
  action: NonNullable<LeadInteractionMemory["lastAssistantAction"]>
) {
  const parts = [
    action.description,
    action.at ? `At: ${action.at}` : "",
    action.assetTitle ? `Asset title: ${action.assetTitle}` : "",
    action.content ? `Stored message content: ${action.content}` : "",
    action.source ? `Source: ${action.source}` : "",
  ].filter(Boolean);
  return parts.join("\n");
}

function formatMessageLine(message: InteractionMemoryMessage) {
  const media = message.metadata.mediaType
    ? ` [${message.metadata.mediaType}${message.metadata.assetTitle ? `: ${message.metadata.assetTitle}` : ""}]`
    : "";
  return `[${message.createdAt}] ${message.role}${media}: ${message.content}`;
}

function formatOutboundLine(message: InteractionMemoryOutbound) {
  const media = message.mediaType
    ? ` ${message.mediaType}${message.assetTitle ? ` "${message.assetTitle}"` : ""}`
    : "text";
  const sentAt = message.sentAt || message.createdAt;
  const template = message.templateName ? ` template=${message.templateName}` : "";
  return `[${sentAt}] ${message.status} ${message.sendMode}${template} (${media}): ${message.content}`;
}

function formatCallLine(call: InteractionMemoryCall) {
  const parts = [
    `[${call.endedAt || call.createdAt}] ${call.status}`,
    call.outcome ? `Outcome: ${call.outcome}` : "",
    call.duration != null ? `Duration: ${call.duration}s` : "",
    call.summary ? `Summary: ${call.summary}` : "",
    call.transcriptExcerpt ? `Transcript excerpt: ${call.transcriptExcerpt}` : "",
  ].filter(Boolean);
  return parts.join(" | ");
}

function formatBookingLine(booking: InteractionMemoryBooking) {
  const parts = [
    `[${booking.startTime}] ${booking.status} ${booking.title}`,
    `Source: ${booking.source}`,
    booking.meetingLink ? `Link: ${booking.meetingLink}` : "",
    booking.notes ? `Notes: ${booking.notes}` : "",
  ].filter(Boolean);
  return parts.join(" | ");
}

function asRecord(value: Prisma.JsonValue | null) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readString(record: Record<string, unknown> | null, key: string) {
  const value = record?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function clampLimit(value: number | undefined, fallback: number, max: number) {
  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.max(1, Math.min(max, Number(value)));
}

function truncate(value: string, maxLength: number) {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength).trim()}...`;
}
