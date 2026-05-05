import type { DeliveryStatus, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";

const logger = createLogger({ component: "automationOutbound" });

export async function createOutboundMessageRecord(input: {
  workspaceId: string;
  leadId: string;
  conversationId?: string | null;
  provider?: string;
  channel?: string;
  externalMessageId?: string | null;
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
    sendMode: input.sendMode,
    status: input.status || "SENT",
    templateId: input.templateId || null,
  });

  const outboundMessage = await prisma.outboundMessage.upsert({
    where: {
      externalMessageId: input.externalMessageId || `local_${Date.now()}_${Math.random()}`,
    },
    create: {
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
      sentAt: input.status === "FAILED" ? null : new Date(),
    },
    update: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId || null,
      provider: input.provider || "WHATSAPP",
      channel: input.channel || "WHATSAPP",
      templateId: input.templateId || null,
      templateName: input.templateName || null,
      sendMode: input.sendMode,
      status: input.status || "SENT",
      content: input.content,
      variableData: input.variableData,
      failedReason: input.failedReason || null,
      ...(input.status === "FAILED" ? {} : { sentAt: new Date() }),
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "OUTBOUND_MESSAGE",
    source: input.provider || "WHATSAPP",
    summary: `Outbound ${String(input.channel || "WHATSAPP").toLowerCase()} message recorded via ${input.sendMode}.`,
    conversationId: input.conversationId || null,
    outboundMessageId: outboundMessage.id,
    occurredAt:
      outboundMessage.sentAt ||
      outboundMessage.createdAt,
    details: {
      provider: input.provider || "WHATSAPP",
      channel: input.channel || "WHATSAPP",
      sendMode: input.sendMode,
      templateId: input.templateId || null,
      templateName: input.templateName || null,
      status: outboundMessage.status,
      externalMessageId: outboundMessage.externalMessageId,
      contentPreview: input.content.slice(0, 280),
    },
  });

  if (input.conversationId) {
    await prisma.conversation.update({
      where: { id: input.conversationId },
      data: {
        updatedAt: outboundMessage.sentAt || outboundMessage.createdAt,
      },
    }).catch((error) => {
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

  timer.success({
    outboundMessageId: outboundMessage.id,
    finalStatus: outboundMessage.status,
  });
  return outboundMessage;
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
