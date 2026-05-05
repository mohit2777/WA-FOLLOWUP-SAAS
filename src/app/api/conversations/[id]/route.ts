import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { createWhatsAppClient } from "@/lib/whatsapp";
import { createAuditLog } from "@/lib/audit";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "conversationApi" });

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

/**
 * GET /api/conversations/[id] — Get full conversation thread with messages
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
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
        id: params.id,
        workspaceId: membership.workspaceId,
      },
      select: {
        id: true,
        channel: true,
        isAiEnabled: true,
        createdAt: true,
        updatedAt: true,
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

    const [messagesDesc, callLogs] = await Promise.all([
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
        where: { leadId: conversation.leadId },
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
    ]);

    return NextResponse.json({
      conversation: {
        ...conversation,
        isAiEnabled: conversation.isAiEnabled,
        messages: messagesDesc.reverse(),
        hasMoreMessages: messagesDesc.length >= messageLimit,
      },
      callLogs,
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
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const membership = await getWorkspaceForAPI(user.id!);
    if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

    const conversation = await prisma.conversation.findFirst({
      where: { id: params.id, workspaceId: membership.workspaceId },
    });
    if (!conversation) return NextResponse.json({ error: "Conversation not found" }, { status: 404 });

    const { isAiEnabled } = await req.json();
    const nextIsAiEnabled = Boolean(isAiEnabled);

    const [updated] = await prisma.$transaction([
      prisma.conversation.update({
        where: { id: params.id },
        data: { isAiEnabled: nextIsAiEnabled },
      }),
      prisma.message.create({
        data: {
          conversationId: params.id,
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
        conversationId: params.id,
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

    refreshLeadMemoryInBackground({
      workspaceId: membership.workspaceId,
      leadId: conversation.leadId,
    });

    createAuditLog({
      workspaceId: membership.workspaceId,
      userId: user.id!,
      action: "conversation.handoff",
      resource: "conversation",
      resourceId: params.id,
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
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const membership = await getWorkspaceForAPI(user.id!);
    if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

    const conversation = await prisma.conversation.findFirst({
      where: { id: params.id, workspaceId: membership.workspaceId },
      include: { lead: true },
    });
    if (!conversation) return NextResponse.json({ error: "Conversation not found" }, { status: 404 });

    if (conversation.isAiEnabled) {
      return NextResponse.json(
        { error: "Switch the conversation to Human Mode before sending a manual reply." },
        { status: 400 }
      );
    }

    const { message } = await req.json();
    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const trimmedMessage = message.trim();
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

    if (canSendWhatsApp && waConfig) {
      const client = createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);
      msgId = await client.sendTextMessage(
        conversation.lead.whatsappPhone,
        trimmedMessage
      );
      deliveryProvider = "WHATSAPP";
    }

    const [msg] = await prisma.$transaction([
      prisma.message.create({
        data: {
          conversationId: params.id,
          role: "ASSISTANT",
          content: trimmedMessage,
          whatsappMsgId: msgId,
          metadata: {
            source: "human_agent",
            userId: user.id,
            deliveryProvider,
          },
        },
      }),
      prisma.conversation.update({
        where: { id: params.id },
        data: { updatedAt: new Date() },
      }),
    ]);

    await Promise.all([
      createOutboundMessageRecord({
        workspaceId: membership.workspaceId,
        leadId: conversation.leadId,
        conversationId: conversation.id,
        externalMessageId: msgId,
        sendMode: "HUMAN_HANDOFF",
        provider: deliveryProvider,
        channel: conversation.channel,
        content: trimmedMessage,
        variableData: {
          source: "human_agent",
          userId: user.id,
          delivery: msgId ? "sent" : "recorded_only",
        },
        refreshMemory: false,
      }),
      touchLeadAutomationState({
        workspaceId: membership.workspaceId,
        leadId: conversation.leadId,
        status: "HANDOFF_REQUIRED",
        patch: {
          handoffReason: "CUSTOMER_REQUESTED_HUMAN",
          lastOutboundAt: new Date(),
          replyRequired: false,
        },
      }),
    ]);

    refreshLeadMemoryInBackground({
      workspaceId: membership.workspaceId,
      leadId: conversation.leadId,
    });

    createAuditLog({
      workspaceId: membership.workspaceId,
      userId: user.id!,
      action: "conversation.manual_message",
      resource: "conversation",
      resourceId: params.id,
      details: msgId
        ? `Manual WhatsApp reply sent by workspace member to lead ${conversation.leadId}`
        : `Manual reply recorded without WhatsApp send for lead ${conversation.leadId}`,
    }).catch(() => {});

    return NextResponse.json({
      message: msg,
      delivery: {
        provider: deliveryProvider,
        status: msgId ? "SENT" : "RECORDED_ONLY",
        externalMessageId: msgId,
      },
    });
  } catch (error) {
    return jsonError(error, "Failed to send manual reply");
  }
}
