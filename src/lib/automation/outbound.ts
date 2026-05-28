import type { DeliveryStatus, Prisma } from "@prisma/client";
import { Prisma as PrismaRuntime } from "@prisma/client";

import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "automationOutbound" });

export function buildOutboundDedupeKey(input: {
  workspaceId: string;
  externalTriggerId: string;
  purpose: string;
}) {
  return [
    "outbound",
    input.workspaceId,
    input.purpose,
    input.externalTriggerId,
  ]
    .map((part) => part.trim())
    .join(":");
}

export async function createOutboundMessageRecord(input: {
  workspaceId: string;
  leadId: string;
  conversationId?: string | null;
  provider?: string;
  channel?: string;
  externalMessageId?: string | null;
  dedupeKey?: string | null;
  templateId?: string | null;
  templateName?: string | null;
  sendMode: string;
  status?: DeliveryStatus;
  content: string;
  variableData?: Prisma.InputJsonValue;
  failedReason?: string | null;
  refreshMemory?: boolean;
}) {
  const timer = logger.startTimer("createOutboundMessageRecord", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId || null,
    externalMessageId: input.externalMessageId || null,
    dedupeKey: input.dedupeKey || null,
    sendMode: input.sendMode,
    status: input.status || "SENT",
    templateId: input.templateId || null,
  });

  const upsertWhere: Prisma.OutboundMessageWhereUniqueInput = input.dedupeKey
    ? { dedupeKey: input.dedupeKey }
    : {
        externalMessageId:
          input.externalMessageId || `local_${Date.now()}_${Math.random()}`,
      };
  const sentAt = input.status === "FAILED" ? null : new Date();
  const outboundMessage = await prisma.outboundMessage.upsert({
    where: upsertWhere,
    create: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId || null,
      provider: input.provider || "WHATSAPP",
      channel: input.channel || "WHATSAPP",
      externalMessageId: input.externalMessageId || null,
      dedupeKey: input.dedupeKey || null,
      templateId: input.templateId || null,
      templateName: input.templateName || null,
      sendMode: input.sendMode,
      status: input.status || "SENT",
      content: input.content,
      variableData: input.variableData,
      failedReason: input.failedReason || null,
      sentAt,
    },
    update: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId || null,
      provider: input.provider || "WHATSAPP",
      channel: input.channel || "WHATSAPP",
      externalMessageId: input.externalMessageId || null,
      templateId: input.templateId || null,
      templateName: input.templateName || null,
      sendMode: input.sendMode,
      status: input.status || "SENT",
      content: input.content,
      variableData: input.variableData,
      failedReason: input.failedReason || null,
      ...(input.status === "FAILED" ? {} : { sentAt }),
    },
  });

  await recordOutboundSideEffects({
    outboundMessage,
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId || null,
    provider: input.provider || "WHATSAPP",
    channel: input.channel || "WHATSAPP",
    sendMode: input.sendMode,
    templateId: input.templateId || null,
    templateName: input.templateName || null,
    content: input.content,
    refreshMemory: input.refreshMemory,
  });

  timer.success({
    outboundMessageId: outboundMessage.id,
    finalStatus: outboundMessage.status,
  });
  return outboundMessage;
}

export async function claimOutboundMessageDispatch(input: {
  workspaceId: string;
  leadId: string;
  conversationId?: string | null;
  provider?: string;
  channel?: string;
  dedupeKey: string;
  sendMode: string;
  content: string;
  variableData?: Prisma.InputJsonValue;
}) {
  try {
    const outboundMessage = await prisma.outboundMessage.create({
      data: {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId || null,
        provider: input.provider || "WHATSAPP",
        channel: input.channel || "WHATSAPP",
        dedupeKey: input.dedupeKey,
        sendMode: input.sendMode,
        status: "QUEUED",
        content: input.content,
        variableData: input.variableData,
      },
    });
    return {
      claimed: true as const,
      reason: null,
      outboundMessage,
    };
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      throw error;
    }

    const existing = await prisma.outboundMessage.findUnique({
      where: { dedupeKey: input.dedupeKey },
    });
    if (!existing) {
      throw error;
    }

    if (canReclaimOutboundMessage(existing)) {
      const reclaimed = await prisma.outboundMessage.update({
        where: { id: existing.id },
        data: {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId || null,
          provider: input.provider || "WHATSAPP",
          channel: input.channel || "WHATSAPP",
          sendMode: input.sendMode,
          status: "QUEUED",
          content: input.content,
          variableData: input.variableData,
          failedReason: null,
        },
      });
      return {
        claimed: true as const,
        reason: "reclaimed_failed_or_stale_dispatch",
        outboundMessage: reclaimed,
      };
    }

    return {
      claimed: false as const,
      reason: existing.externalMessageId
        ? "already_sent"
        : "dispatch_already_claimed",
      outboundMessage: existing,
    };
  }
}

export async function completeOutboundMessageDispatch(input: {
  outboundMessageId: string;
  externalMessageId: string;
  content: string;
  variableData?: Prisma.InputJsonValue;
  refreshMemory?: boolean;
}) {
  const outboundMessage = await prisma.outboundMessage.update({
    where: { id: input.outboundMessageId },
    data: {
      externalMessageId: input.externalMessageId,
      status: "SENT",
      content: input.content,
      variableData: input.variableData,
      failedReason: null,
      sentAt: new Date(),
    },
  });

  await recordOutboundSideEffects({
    outboundMessage,
    workspaceId: outboundMessage.workspaceId,
    leadId: outboundMessage.leadId,
    conversationId: outboundMessage.conversationId,
    provider: outboundMessage.provider,
    channel: outboundMessage.channel,
    sendMode: outboundMessage.sendMode,
    templateId: outboundMessage.templateId,
    templateName: outboundMessage.templateName,
    content: input.content,
    refreshMemory: input.refreshMemory,
  });

  return outboundMessage;
}

export async function failOutboundMessageDispatch(input: {
  outboundMessageId: string;
  reason: string;
}) {
  return prisma.outboundMessage.update({
    where: { id: input.outboundMessageId },
    data: {
      status: "FAILED",
      failedReason: input.reason.slice(0, 1000),
    },
  });
}

export async function updateOutboundMessageStatus(
  externalMessageId: string,
  status: DeliveryStatus,
  timestamp?: Date
) {
  const timer = logger.startTimer("updateOutboundMessageStatus", {
    externalMessageId,
    status,
    timestamp: timestamp || null,
  });
  const existing = await prisma.outboundMessage.findFirst({
    where: { externalMessageId },
  });

  const data: Record<string, unknown> = { status };

  if (status === "DELIVERED") data.deliveredAt = timestamp || new Date();
  if (status === "READ") data.readAt = timestamp || new Date();
  if (status === "FAILED") data.failedReason = "Provider reported delivery failure";

  await prisma.outboundMessage.updateMany({
    where: { externalMessageId },
    data,
  });

  if (!existing) {
    logger.warn("updateOutboundMessageStatus.missingRecord", {
      externalMessageId,
      status,
    });
    timer.success({
      matchedExistingRecord: false,
    });
    return;
  }

  await recordLeadTimelineEvent({
    workspaceId: existing.workspaceId,
    leadId: existing.leadId,
    type: "DELIVERY_STATUS_UPDATED",
    source: existing.provider,
    summary: `Message delivery status changed to ${status.toLowerCase()}.`,
    conversationId: existing.conversationId,
    outboundMessageId: existing.id,
    occurredAt: timestamp || new Date(),
    details: {
      externalMessageId,
      status,
      channel: existing.channel,
      provider: existing.provider,
    },
  });

  await refreshLeadMemory({
    workspaceId: existing.workspaceId,
    leadId: existing.leadId,
    mode: "light",
  });

  timer.success({
    matchedExistingRecord: true,
    outboundMessageId: existing.id,
    workspaceId: existing.workspaceId,
    leadId: existing.leadId,
  });
}

async function recordOutboundSideEffects(input: {
  outboundMessage: {
    id: string;
    status: DeliveryStatus;
    externalMessageId: string | null;
    sentAt: Date | null;
    createdAt: Date;
  };
  workspaceId: string;
  leadId: string;
  conversationId?: string | null;
  provider: string;
  channel: string;
  sendMode: string;
  templateId?: string | null;
  templateName?: string | null;
  content: string;
  refreshMemory?: boolean;
}) {
  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "OUTBOUND_MESSAGE",
    source: input.provider,
    summary: `Outbound ${input.channel.toLowerCase()} message recorded via ${input.sendMode}.`,
    conversationId: input.conversationId || null,
    outboundMessageId: input.outboundMessage.id,
    occurredAt: input.outboundMessage.sentAt || input.outboundMessage.createdAt,
    details: {
      provider: input.provider,
      channel: input.channel,
      sendMode: input.sendMode,
      templateId: input.templateId || null,
      templateName: input.templateName || null,
      status: input.outboundMessage.status,
      externalMessageId: input.outboundMessage.externalMessageId,
      contentPreview: input.content.slice(0, 280),
    },
  });

  if (input.conversationId) {
    await prisma.conversation
      .update({
        where: { id: input.conversationId },
        data: {
          updatedAt: input.outboundMessage.sentAt || input.outboundMessage.createdAt,
        },
      })
      .catch((error) => {
        logger.warn("createOutboundMessageRecord.conversationTouchFailed", {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          error,
        });
      });
  }

  if (input.refreshMemory !== false) {
    await refreshLeadMemory({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      mode: "light",
    });
  }
}

function canReclaimOutboundMessage(
  message: { status: DeliveryStatus; externalMessageId: string | null }
) {
  if (message.externalMessageId) {
    return false;
  }
  return message.status === "FAILED";
}

function isUniqueConstraintError(error: unknown) {
  return (
    error instanceof PrismaRuntime.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
