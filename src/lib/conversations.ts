import type { ConversationChannel } from "@prisma/client";

import { prisma } from "@/lib/db";
import { isPrismaKnownRequestError } from "@/lib/prisma-errors";

export async function getOrCreateActiveConversation(input: {
  workspaceId: string;
  leadId: string;
  channel?: ConversationChannel;
  isAiEnabled?: boolean;
}) {
  const channel = input.channel || "WHATSAPP";
  const existing = await prisma.conversation.findFirst({
    where: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      channel,
      isActive: true,
    },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
  });

  if (existing) {
    return existing;
  }

  try {
    return await prisma.conversation.create({
      data: {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        channel,
        isActive: true,
        isAiEnabled: input.isAiEnabled ?? true,
      },
    });
  } catch (error) {
    if (!isPrismaKnownRequestError(error) || error.code !== "P2002") {
      throw error;
    }

    const conversation = await prisma.conversation.findFirst({
      where: {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        channel,
        isActive: true,
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    });

    if (!conversation) {
      throw error;
    }

    return conversation;
  }
}
