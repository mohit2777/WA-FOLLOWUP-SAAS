import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { createWhatsAppClient } from "@/lib/whatsapp";
import { createAuditLog } from "@/lib/audit";
import {
  CONVERSATION_MEDIA_MAX_FILES,
  saveConversationMediaFile,
  validateConversationMediaFile,
  type StoredConversationMedia,
} from "@/lib/conversation-media";
import type { Message, Prisma } from "@prisma/client";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { createLogger } from "@/lib/logging";
import { getLeadMemoryDashboardView } from "@/lib/lead-memory-dashboard-view";
import { cancelDeterministicRoutingJobsForLead } from "@/lib/services/lead-routing";

const logger = createLogger({ component: "conversationApi" });
const MAX_MANUAL_MESSAGE_CHARS = 4096;
const MAX_MEDIA_CAPTION_CHARS = 1024;

export const dynamic = "force-dynamic";

function clampNumber(value: string | null, fallback: number, min: number, max: number) {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.min(Math.max(Math.round(parsed), min), max);
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function jsonError(error: unknown, fallback: string, status = 500) {
  logger.error("conversationApi.requestFailed", undefined, {
    error,
    fallback,
  });
  return NextResponse.json(
    { error: errorMessage(error) || fallback },
    { status }
  );
}

function refreshLeadMemoryInBackground(input: {
  workspaceId: string;
  leadId: string;
}) {
  setTimeout(() => {
    refreshLeadMemory({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      mode: "light",
    }).catch((error) => {
      logger.warn("conversationApi.memoryRefreshSkipped", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        error,
      });
    });
  }, 0);
}

function trimText(value: unknown, maxLength: number) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().slice(0, maxLength);
}

function getFileName(file: File) {
  return file.name?.trim() || "media";
}

async function parseManualReplyRequest(req: NextRequest) {
  const contentType = req.headers.get("content-type") || "";

  if (contentType.toLowerCase().includes("multipart/form-data")) {
    const form = await req.formData();
    const message = trimText(form.get("message"), MAX_MANUAL_MESSAGE_CHARS);
    const captions = form
      .getAll("captions")
      .map((value) => trimText(value, MAX_MEDIA_CAPTION_CHARS));
    const files = form
      .getAll("media")
      .filter((value): value is File => value instanceof File && value.size > 0);

    if (files.length > CONVERSATION_MEDIA_MAX_FILES) {
      throw new Error(
        `You can attach up to ${CONVERSATION_MEDIA_MAX_FILES} media files at once.`
      );
    }

    for (const file of files) {
      validateConversationMediaFile({
        fileName: getFileName(file),
        mimeType: file.type,
        size: file.size,
      });
    }

    return {
      message,
      attachments: files.map((file, index) => ({
        file,
        caption: captions[index] || "",
      })),
    };
  }

  const body = await req.json();
  return {
    message: trimText(body?.message, MAX_MANUAL_MESSAGE_CHARS),
    attachments: [] as Array<{ file: File; caption: string }>,
  };
}

function buildMediaMessageContent(media: StoredConversationMedia, caption: string) {
  if (caption) {
    return caption;
  }

  return `Sent ${media.kind}: ${media.fileName}`;
}

function buildMediaMetadata(input: {
  userId: string;
  deliveryProvider: string;
  media: StoredConversationMedia;
  caption: string;
}): Prisma.InputJsonObject {
  return {
    source: "human_agent",
    userId: input.userId,
    deliveryProvider: input.deliveryProvider,
    media: {
      kind: input.media.kind,
      url: input.media.publicUrl,
      fileName: input.media.fileName,
      mimeType: input.media.mimeType,
      size: input.media.size,
      caption: input.caption || null,
      storagePath: input.media.storagePath,
    },
  };
}

/**
 * GET /api/conversations/[id] — Get full conversation thread with messages
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const membership = await getWorkspaceForAPI(user.id!);
    if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

    const messageLimit = clampNumber(
      req.nextUrl.searchParams.get("messageLimit"),
      150,
      25,
      300
    );

    const conversation = await prisma.conversation.findFirst({
      where: {
        id,
        workspaceId: membership.workspaceId,
      },
      select: {
        id: true,
        channel: true,
        isAiEnabled: true,
        createdAt: true,
        updatedAt: true,
        workspaceId: true,
        leadId: true,
        lead: {
          select: {
            id: true,
            name: true,
            whatsappName: true,
            whatsappPhone: true,
            email: true,
            company: true,
            status: true,
            score: true,
            tags: true,
            profilePictureUrl: true,
          },
        },
      },
    });

    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const [messagesDesc, callLogs, memoryView] = await Promise.all([
      prisma.message.findMany({
        where: { conversationId: conversation.id },
        orderBy: { createdAt: "desc" },
        take: messageLimit,
        select: {
          id: true,
          role: true,
          content: true,
          createdAt: true,
          metadata: true,
        },
      }),
      prisma.callLog.findMany({
        where: { leadId: conversation.leadId, lead: { workspaceId: conversation.workspaceId } },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          status: true,
          duration: true,
          summary: true,
          transcript: true,
          outcome: true,
          createdAt: true,
          endedAt: true,
        },
      }),
      getLeadMemoryDashboardView({
        workspaceId: conversation.workspaceId,
        leadId: conversation.leadId,
        conversationId: conversation.id,
      }).catch((error) => {
        logger.warn("conversationApi.memoryViewSkipped", {
          conversationId: conversation.id,
          leadId: conversation.leadId,
          error,
        });
        return null;
      }),
    ]);

    return NextResponse.json({
      conversation: {
        ...conversation,
        isAiEnabled: conversation.isAiEnabled,
        messages: messagesDesc.reverse(),
        hasMoreMessages: messagesDesc.length >= messageLimit,
      },
      callLogs,
      memoryView,
    });
  } catch (error) {
    return jsonError(error, "Failed to load conversation");
  }
}

/**
 * PATCH /api/conversations/[id] — Toggle AI / human handover
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const membership = await getWorkspaceForAPI(user.id!);
    if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

    const conversation = await prisma.conversation.findFirst({
      where: { id, workspaceId: membership.workspaceId },
    });
    if (!conversation) return NextResponse.json({ error: "Conversation not found" }, { status: 404 });

    const { isAiEnabled } = await req.json();
    const nextIsAiEnabled = Boolean(isAiEnabled);

    const [updated] = await prisma.$transaction([
      prisma.conversation.update({
        where: { id },
        data: { isAiEnabled: nextIsAiEnabled },
      }),
      prisma.message.create({
        data: {
          conversationId: id,
          role: "SYSTEM",
          content: nextIsAiEnabled
            ? "AI chatbot re-enabled by agent"
            : "Human agent took over the conversation",
        },
      }),
    ]);

    await Promise.all([
      recordLeadTimelineEvent({
        workspaceId: membership.workspaceId,
        leadId: conversation.leadId,
        type: "HANDOFF_CHANGED",
        source: nextIsAiEnabled ? "WORKSPACE_MEMBER" : "HUMAN_AGENT",
        summary: nextIsAiEnabled
          ? "AI chatbot was re-enabled for the conversation."
          : "Conversation was handed over to a human agent.",
        conversationId: id,
        details: {
          isAiEnabled: nextIsAiEnabled,
          previousValue: conversation.isAiEnabled,
        },
      }),
      touchLeadAutomationState({
        workspaceId: membership.workspaceId,
        leadId: conversation.leadId,
        status: nextIsAiEnabled ? "ACTIVE" : "HANDOFF_REQUIRED",
        patch: {
          handoffReason: nextIsAiEnabled ? null : "CUSTOMER_REQUESTED_HUMAN",
          replyRequired: false,
        },
      }),
    ]);

    if (!nextIsAiEnabled) {
      await cancelDeterministicRoutingJobsForLead({
        workspaceId: membership.workspaceId,
        leadId: conversation.leadId,
        reason: "manual_human_takeover",
      }).catch((error) => {
        logger.warn("conversationApi.cancelRoutingJobsFailed", {
          conversationId: id,
          leadId: conversation.leadId,
          error,
        });
      });
    }

    refreshLeadMemoryInBackground({
      workspaceId: membership.workspaceId,
      leadId: conversation.leadId,
    });

    createAuditLog({
      workspaceId: membership.workspaceId,
      userId: user.id!,
      action: "conversation.handoff",
      resource: "conversation",
      resourceId: id,
      details: nextIsAiEnabled
        ? "AI chatbot re-enabled by workspace member"
        : "Conversation handed over to human agent",
    }).catch(() => {});

    return NextResponse.json({ isAiEnabled: updated.isAiEnabled });
  } catch (error) {
    return jsonError(error, "Failed to update conversation mode");
  }
}

/**
 * POST /api/conversations/[id] — Send a message as human agent
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const membership = await getWorkspaceForAPI(user.id!);
    if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

    const conversation = await prisma.conversation.findFirst({
      where: { id, workspaceId: membership.workspaceId },
      include: { lead: true },
    });
    if (!conversation) return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    const userId = user.id!;
    const workspaceId = membership.workspaceId;
    const conversationId = conversation.id;
    const leadId = conversation.leadId;
    const channel = conversation.channel;
    const leadPhone = conversation.lead.whatsappPhone;

    if (conversation.isAiEnabled) {
      return NextResponse.json(
        { error: "Switch the conversation to Human Mode before sending a manual reply." },
        { status: 400 }
      );
    }

    let manualReply;
    try {
      manualReply = await parseManualReplyRequest(req);
    } catch (error) {
      return NextResponse.json(
        { error: errorMessage(error) || "Invalid manual reply payload" },
        { status: 400 }
      );
    }

    const trimmedMessage = manualReply.message;
    if (!trimmedMessage && manualReply.attachments.length === 0) {
      return NextResponse.json(
        { error: "Message or media attachment is required" },
        { status: 400 }
      );
    }

    const waConfig = await prisma.whatsAppConfig.findUnique({
      where: { workspaceId: membership.workspaceId },
      select: {
        accessToken: true,
        phoneNumberId: true,
      },
    });
    const canSendWhatsApp = Boolean(
      waConfig?.accessToken?.trim() && waConfig?.phoneNumberId?.trim()
    );
    let msgId: string | null = null;
    let deliveryProvider = "MANUAL";
    const client =
      canSendWhatsApp && waConfig
        ? createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId)
        : null;
    const createdMessages: Message[] = [];

    const createManualMessage = async (input: {
      content: string;
      externalMessageId: string | null;
      deliveryProvider: string;
      sendMode: string;
      metadata: Prisma.InputJsonObject;
      variableData: Prisma.InputJsonObject;
    }) => {
      const [msg] = await prisma.$transaction([
        prisma.message.create({
          data: {
            conversationId,
            role: "ASSISTANT",
            content: input.content,
            whatsappMsgId: input.externalMessageId,
            metadata: input.metadata,
          },
        }),
        prisma.conversation.update({
          where: { id: conversationId },
          data: { updatedAt: new Date() },
        }),
      ]);

      await createOutboundMessageRecord({
        workspaceId,
        leadId,
        conversationId,
        externalMessageId: input.externalMessageId,
        sendMode: input.sendMode,
        provider: input.deliveryProvider,
        channel,
        content: input.content,
        variableData: input.variableData,
        refreshMemory: false,
      });

      createdMessages.push(msg);
      return msg;
    };

    if (trimmedMessage) {
      if (client) {
        msgId = await client.sendTextMessage(
          leadPhone,
          trimmedMessage
        );
        deliveryProvider = "WHATSAPP";
      }

      await createManualMessage({
        content: trimmedMessage,
        externalMessageId: msgId,
        deliveryProvider,
        sendMode: "HUMAN_HANDOFF",
        metadata: {
          source: "human_agent",
          userId,
          deliveryProvider,
        },
        variableData: {
          source: "human_agent",
          userId,
          delivery: msgId ? "sent" : "recorded_only",
        },
      });
    }

    for (const attachment of manualReply.attachments) {
      const buffer = Buffer.from(await attachment.file.arrayBuffer());
      const media = await saveConversationMediaFile({
        workspaceId,
        fileName: getFileName(attachment.file),
        mimeType: attachment.file.type,
        buffer,
      });
      const caption = trimText(attachment.caption, MAX_MEDIA_CAPTION_CHARS);
      const mediaDeliveryProvider = client ? "WHATSAPP" : "MANUAL";
      let mediaMessageId: string | null = null;

      if (client) {
        mediaMessageId = await client.sendMediaMessage(
          leadPhone,
          {
            type: media.kind,
            url: media.publicUrl,
            caption,
            fileName: media.fileName,
          }
        );
      }
      const messageCaption = client && media.kind === "audio" ? "" : caption;
      const content = buildMediaMessageContent(media, messageCaption);

      await createManualMessage({
        content,
        externalMessageId: mediaMessageId,
        deliveryProvider: mediaDeliveryProvider,
        sendMode: "HUMAN_HANDOFF_MEDIA",
        metadata: buildMediaMetadata({
          userId,
          deliveryProvider: mediaDeliveryProvider,
          media,
          caption: messageCaption,
        }),
        variableData: {
          source: "human_agent",
          userId,
          delivery: mediaMessageId ? "sent" : "recorded_only",
          media: {
            kind: media.kind,
            fileName: media.fileName,
            mimeType: media.mimeType,
            size: media.size,
            publicUrl: media.publicUrl,
            caption: caption || null,
          },
        },
      });

      if (client && media.kind === "audio" && caption) {
        const audioCaptionMessageId = await client.sendTextMessage(
          leadPhone,
          caption
        );
        await createManualMessage({
          content: caption,
          externalMessageId: audioCaptionMessageId,
          deliveryProvider: "WHATSAPP",
          sendMode: "HUMAN_HANDOFF_AUDIO_CAPTION",
          metadata: {
            source: "human_agent",
            userId,
            deliveryProvider: "WHATSAPP",
            relatedMediaMessageId: mediaMessageId,
          },
          variableData: {
            source: "human_agent",
            userId,
            delivery: "sent",
            relatedMediaMessageId: mediaMessageId,
          },
        });
      }
    }

    await touchLeadAutomationState({
      workspaceId,
      leadId,
      status: "HANDOFF_REQUIRED",
      patch: {
        handoffReason: "CUSTOMER_REQUESTED_HUMAN",
        lastOutboundAt: new Date(),
        replyRequired: false,
      },
    });
    await cancelDeterministicRoutingJobsForLead({
      workspaceId,
      leadId,
      reason: "human_manual_reply",
    }).catch((error) => {
      logger.warn("conversationApi.manualReplyCancelRoutingJobsFailed", {
        conversationId,
        leadId,
        error,
      });
    });

    refreshLeadMemoryInBackground({
      workspaceId,
      leadId,
    });

    createAuditLog({
      workspaceId,
      userId,
      action: "conversation.manual_message",
      resource: "conversation",
      resourceId: id,
      details:
        canSendWhatsApp && createdMessages.length > 0
          ? `Manual WhatsApp reply sent by workspace member to lead ${leadId}`
          : `Manual reply recorded without WhatsApp send for lead ${leadId}`,
    }).catch(() => {});

    return NextResponse.json({
      message: createdMessages[0] || null,
      messages: createdMessages,
      delivery: {
        provider: canSendWhatsApp ? "WHATSAPP" : "MANUAL",
        status: canSendWhatsApp ? "SENT" : "RECORDED_ONLY",
        externalMessageId: msgId,
      },
    });
  } catch (error) {
    return jsonError(error, "Failed to send manual reply");
  }
}
