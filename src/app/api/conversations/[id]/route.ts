import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { createWhatsAppClient } from "@/lib/whatsapp";
import { createAuditLog } from "@/lib/audit";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";

/**
 * GET /api/conversations/[id] — Get full conversation thread with messages
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const conversation = await prisma.conversation.findFirst({
    where: {
      id: params.id,
      workspaceId: membership.workspaceId,
    },
    include: {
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
      messages: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  // Also fetch call logs for this lead (include transcript)
  const callLogs = await prisma.callLog.findMany({
    where: { leadId: conversation.leadId },
    orderBy: { createdAt: "desc" },
    take: 10,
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
  });

  return NextResponse.json({
    conversation: { ...conversation, isAiEnabled: conversation.isAiEnabled },
    callLogs,
  });
}

/**
 * PATCH /api/conversations/[id] — Toggle AI / human handover
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const conversation = await prisma.conversation.findFirst({
    where: { id: params.id, workspaceId: membership.workspaceId },
  });
  if (!conversation) return NextResponse.json({ error: "Conversation not found" }, { status: 404 });

  const { isAiEnabled } = await req.json();

  const updated = await prisma.conversation.update({
    where: { id: params.id },
    data: { isAiEnabled: Boolean(isAiEnabled) },
  });

  // Log the handover as a system message
  await prisma.message.create({
    data: {
      conversationId: params.id,
      role: "SYSTEM",
      content: isAiEnabled
        ? "AI chatbot re-enabled by agent"
        : "Human agent took over the conversation",
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: membership.workspaceId,
    leadId: conversation.leadId,
    type: "HANDOFF_CHANGED",
    source: isAiEnabled ? "WORKSPACE_MEMBER" : "HUMAN_AGENT",
    summary: isAiEnabled
      ? "AI chatbot was re-enabled for the conversation."
      : "Conversation was handed over to a human agent.",
    conversationId: params.id,
    details: {
      isAiEnabled: Boolean(isAiEnabled),
      previousValue: conversation.isAiEnabled,
    },
  });

  await touchLeadAutomationState({
    workspaceId: membership.workspaceId,
    leadId: conversation.leadId,
    status: isAiEnabled ? "ACTIVE" : "HANDOFF_REQUIRED",
    patch: {
      handoffReason: isAiEnabled ? null : "CUSTOMER_REQUESTED_HUMAN",
      replyRequired: false,
    },
  });

  await refreshLeadMemory({
    workspaceId: membership.workspaceId,
    leadId: conversation.leadId,
    mode: "full",
  });

  createAuditLog({
    workspaceId: membership.workspaceId,
    userId: user.id!,
    action: "conversation.handoff",
    resource: "conversation",
    resourceId: params.id,
    details: isAiEnabled
      ? "AI chatbot re-enabled by workspace member"
      : "Conversation handed over to human agent",
  }).catch(() => {});

  return NextResponse.json({ isAiEnabled: updated.isAiEnabled });
}

/**
 * POST /api/conversations/[id] — Send a message as human agent
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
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

  // Send via WhatsApp
  const waConfig = await prisma.whatsAppConfig.findUnique({
    where: { workspaceId: membership.workspaceId },
  });

  if (waConfig) {
    try {
      const client = createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);
      const msgId = await client.sendTextMessage(conversation.lead.whatsappPhone, message.trim());

      const msg = await prisma.message.create({
        data: {
          conversationId: params.id,
          role: "ASSISTANT",
          content: message.trim(),
          whatsappMsgId: msgId,
          metadata: { source: "human_agent", userId: user.id },
        },
      });

      await createOutboundMessageRecord({
        workspaceId: membership.workspaceId,
        leadId: conversation.leadId,
        conversationId: conversation.id,
        externalMessageId: msgId,
        sendMode: "HUMAN_HANDOFF",
        content: message.trim(),
        variableData: { source: "human_agent", userId: user.id },
      });

      await touchLeadAutomationState({
        workspaceId: membership.workspaceId,
        leadId: conversation.leadId,
        status: "HANDOFF_REQUIRED",
        patch: {
          handoffReason: "CUSTOMER_REQUESTED_HUMAN",
          lastOutboundAt: new Date(),
          replyRequired: false,
        },
      });

      await refreshLeadMemory({
        workspaceId: membership.workspaceId,
        leadId: conversation.leadId,
        mode: "full",
      });

      createAuditLog({
        workspaceId: membership.workspaceId,
        userId: user.id!,
        action: "conversation.manual_message",
        resource: "conversation",
        resourceId: params.id,
        details: `Manual WhatsApp reply sent by workspace member to lead ${conversation.leadId}`,
      }).catch(() => {});

      return NextResponse.json(msg);
    } catch (error: any) {
      return NextResponse.json({ error: error.message || "Failed to send message" }, { status: 500 });
    }
  }

  // If no WhatsApp config, just save the message
  const msg = await prisma.message.create({
    data: {
      conversationId: params.id,
      role: "ASSISTANT",
      content: message.trim(),
      metadata: { source: "human_agent", userId: user.id },
    },
  });

  await createOutboundMessageRecord({
    workspaceId: membership.workspaceId,
    leadId: conversation.leadId,
    conversationId: conversation.id,
    sendMode: "HUMAN_HANDOFF",
    provider: "MANUAL",
    channel: conversation.channel,
    content: message.trim(),
    variableData: { source: "human_agent", userId: user.id, delivery: "not_sent" },
  });

  await touchLeadAutomationState({
    workspaceId: membership.workspaceId,
    leadId: conversation.leadId,
    status: "HANDOFF_REQUIRED",
    patch: {
      handoffReason: "CUSTOMER_REQUESTED_HUMAN",
      lastOutboundAt: new Date(),
      replyRequired: false,
    },
  });

  await refreshLeadMemory({
    workspaceId: membership.workspaceId,
    leadId: conversation.leadId,
    mode: "full",
  });

  createAuditLog({
    workspaceId: membership.workspaceId,
    userId: user.id!,
    action: "conversation.manual_message",
    resource: "conversation",
    resourceId: params.id,
    details: `Manual reply recorded without WhatsApp send for lead ${conversation.leadId}`,
  }).catch(() => {});

  return NextResponse.json(msg);
}
