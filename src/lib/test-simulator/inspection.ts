import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
export async function buildLeadInspectionData(leadId: string) {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      conversations: {
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
            take: 50,
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 1,
      },
      callLogs: { orderBy: { createdAt: "desc" }, take: 5 },
      bookings: { orderBy: { createdAt: "desc" }, take: 5 },
      sequenceEnrollments: {
        include: { sequence: { select: { name: true } } },
        orderBy: { startedAt: "desc" },
        take: 5,
      },
    },
  });

  if (!lead) {
    return null;
  }

  const [automationState, memory, timeline, outboundMessages, automationJobs] =
    await Promise.all([
      prisma.leadAutomationState.findUnique({
        where: { leadId: lead.id },
      }),
      prisma.leadMemory.findUnique({
        where: { leadId: lead.id },
      }),
      prisma.leadTimelineEvent.findMany({
        where: { leadId: lead.id },
        orderBy: { occurredAt: "desc" },
        take: 12,
      }),
      prisma.outboundMessage.findMany({
        where: { leadId: lead.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.automationJob.findMany({
        where: { leadId: lead.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
    ]);

  const externalIds = [
    ...lead.callLogs.map((call) => call.providerCallId),
    ...outboundMessages
      .map((message) => message.externalMessageId)
      .filter((value): value is string => Boolean(value)),
  ];

  const providerEvents = await prisma.providerEvent.findMany({
    where: externalIds.length
      ? {
          OR: [
            { externalEventId: { in: externalIds } },
            { workspaceId: lead.workspaceId },
          ],
        }
      : { workspaceId: lead.workspaceId },
    orderBy: { receivedAt: "desc" },
    take: 10,
  });

  return {
    lead: {
      id: lead.id,
      workspaceId: lead.workspaceId,
      name: lead.name || lead.whatsappName,
      phone: lead.whatsappPhone,
      email: lead.email,
      company: lead.company,
      status: lead.status,
      score: lead.score,
      metadata: lead.metadata,
    },
    conversation: lead.conversations[0]
      ? {
          id: lead.conversations[0].id,
          messageCount: lead.conversations[0].messages.length,
          messages: lead.conversations[0].messages.map((message) => ({
            role: message.role,
            content: message.content,
            createdAt: message.createdAt,
            metadata: message.metadata,
          })),
        }
      : null,
    calls: lead.callLogs.map((call) => ({
      id: call.id,
      providerCallId: call.providerCallId,
      status: call.status,
      duration: call.duration,
      outcome: call.outcome,
      summary: call.summary,
      createdAt: call.createdAt,
      endedAt: call.endedAt,
    })),
    bookings: lead.bookings,
    sequences: lead.sequenceEnrollments.map((enrollment) => ({
      sequenceId: enrollment.sequenceId,
      sequenceName: enrollment.sequence.name,
      status: enrollment.status,
      currentNodeId: enrollment.currentNodeId,
      startedAt: enrollment.startedAt,
      completedAt: enrollment.completedAt,
      metadata: enrollment.metadata,
    })),
    automationState,
    memory,
    outboundMessages,
    timeline,
    automationJobs,
    providerEvents,
  };
}

async function buildWorkspaceInspectionData(workspaceId: string) {
  const [
    leadCount,
    conversationCount,
    messageCount,
    callCount,
    outboundMessageCount,
    handoffCount,
    recentLeads,
    recentJobs,
    recentProviderEvents,
  ] = await Promise.all([
    prisma.lead.count({ where: { workspaceId } }),
    prisma.conversation.count({ where: { workspaceId } }),
    prisma.message.count({
      where: { conversation: { workspaceId } },
    }),
    prisma.callLog.count({ where: { lead: { workspaceId } } }),
    prisma.outboundMessage.count({ where: { workspaceId } }),
    prisma.leadAutomationState.count({
      where: { workspaceId, status: "HANDOFF_REQUIRED" },
    }),
    prisma.lead.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: {
        id: true,
        name: true,
        whatsappName: true,
        whatsappPhone: true,
        status: true,
        score: true,
        updatedAt: true,
      },
    }),
    prisma.automationJob.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.providerEvent.findMany({
      where: { workspaceId },
      orderBy: { receivedAt: "desc" },
      take: 10,
    }),
  ]);

  return {
    summary: {
      leadCount,
      conversationCount,
      messageCount,
      callCount,
      outboundMessageCount,
      handoffCount,
    },
    recentLeads,
    recentJobs,
    recentProviderEvents,
  };
}

// â”€â”€â”€ CHECK PIPELINE STATUS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function handleCheckStatus(body: { leadId?: string; workspaceId?: string }) {
  const { leadId, workspaceId } = body;

  if (!leadId && !workspaceId) {
    return NextResponse.json(
      { error: "Provide either leadId or workspaceId" },
      { status: 400 }
    );
  }

  if (leadId) {
    const data = await buildLeadInspectionData(leadId);
    if (!data) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data,
    });
  }

  return NextResponse.json({
    success: true,
    data: await buildWorkspaceInspectionData(workspaceId!),
  });
}
