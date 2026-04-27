import type { DeliveryStatus, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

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
}) {
  return prisma.outboundMessage.upsert({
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
}

export async function updateOutboundMessageStatus(
  externalMessageId: string,
  status: DeliveryStatus,
  timestamp?: Date
) {
  const data: Record<string, unknown> = { status };

  if (status === "DELIVERED") data.deliveredAt = timestamp || new Date();
  if (status === "READ") data.readAt = timestamp || new Date();
  if (status === "FAILED") data.failedReason = "Provider reported delivery failure";

  await prisma.outboundMessage.updateMany({
    where: { externalMessageId },
    data,
  });
}
