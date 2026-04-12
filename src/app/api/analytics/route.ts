import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const workspaceId = membership.workspaceId;
  const period = req.nextUrl.searchParams.get("period") || "30d";

  // Calculate date range
  const now = new Date();
  let startDate: Date;
  switch (period) {
    case "7d":
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case "30d":
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    case "90d":
      startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      break;
    default:
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }

  const [
    totalLeads,
    newLeads,
    qualifiedLeads,
    bookedLeads,
    totalConversations,
    totalMessages,
    totalCalls,
    completedCalls,
    totalBookings,
    leadsByStatus,
    recentLeads,
  ] = await Promise.all([
    prisma.lead.count({ where: { workspaceId } }),
    prisma.lead.count({ where: { workspaceId, createdAt: { gte: startDate } } }),
    prisma.lead.count({ where: { workspaceId, status: "QUALIFIED" } }),
    prisma.lead.count({ where: { workspaceId, status: "BOOKED" } }),
    prisma.conversation.count({ where: { workspaceId, createdAt: { gte: startDate } } }),
    prisma.message.count({
      where: { conversation: { workspaceId }, createdAt: { gte: startDate } },
    }),
    prisma.callLog.count({
      where: { lead: { workspaceId }, createdAt: { gte: startDate } },
    }),
    prisma.callLog.count({
      where: { lead: { workspaceId }, status: "COMPLETED", createdAt: { gte: startDate } },
    }),
    prisma.booking.count({
      where: { workspaceId, createdAt: { gte: startDate } },
    }),
    prisma.lead.groupBy({
      by: ["status"],
      where: { workspaceId },
      _count: { _all: true },
    }),
    prisma.lead.findMany({
      where: { workspaceId, createdAt: { gte: startDate } },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        name: true,
        whatsappName: true,
        status: true,
        score: true,
        createdAt: true,
      },
    }),
  ]);

  const qualificationRate = newLeads > 0 ? Math.round((qualifiedLeads / totalLeads) * 100) : 0;
  const bookingRate = qualifiedLeads > 0 ? Math.round((bookedLeads / qualifiedLeads) * 100) : 0;
  const callSuccessRate = totalCalls > 0 ? Math.round((completedCalls / totalCalls) * 100) : 0;

  // ROI metrics — estimate human hours saved
  // Average: 5 min per manual follow-up message, 15 min per call setup, 10 min per lead qualification
  const hoursFollowUp = Math.round((totalMessages * 5) / 60);
  const hoursCallSetup = Math.round((totalCalls * 15) / 60);
  const hoursQualification = Math.round((qualifiedLeads * 10) / 60);
  const totalHoursSaved = hoursFollowUp + hoursCallSetup + hoursQualification;

  // Conversion funnel
  const convertedLeads = await prisma.lead.count({
    where: { workspaceId, status: "CONVERTED" },
  });
  const conversionRate = totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;

  // Response time - average time from lead creation to first message
  const leadsWithFirstMessage = await prisma.lead.findMany({
    where: { workspaceId, createdAt: { gte: startDate } },
    select: {
      createdAt: true,
      conversations: {
        select: {
          messages: {
            where: { role: "ASSISTANT" },
            orderBy: { createdAt: "asc" },
            take: 1,
            select: { createdAt: true },
          },
        },
        take: 1,
      },
    },
    take: 100,
  });

  let avgResponseMinutes = 0;
  const responseTimes: number[] = [];
  for (const lead of leadsWithFirstMessage) {
    const firstMsg = lead.conversations[0]?.messages[0];
    if (firstMsg) {
      const diff = (new Date(firstMsg.createdAt).getTime() - new Date(lead.createdAt).getTime()) / 60000;
      if (diff > 0 && diff < 1440) responseTimes.push(diff); // ignore > 24h
    }
  }
  if (responseTimes.length > 0) {
    avgResponseMinutes = Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length);
  }

  return NextResponse.json({
    period,
    overview: {
      totalLeads,
      newLeads,
      qualifiedLeads,
      bookedLeads,
      qualificationRate,
      bookingRate,
      callSuccessRate,
    },
    activity: {
      conversations: totalConversations,
      messages: totalMessages,
      calls: totalCalls,
      completedCalls,
      bookings: totalBookings,
    },
    roi: {
      totalHoursSaved,
      hoursFollowUp,
      hoursCallSetup,
      hoursQualification,
      convertedLeads,
      conversionRate,
      avgResponseMinutes,
      // Estimated cost savings: avg sales rep costs ~$25/hr
      estimatedSavings: totalHoursSaved * 25,
    },
    leadsByStatus: leadsByStatus.map((s) => ({
      status: s.status,
      count: s._count._all,
    })),
    recentLeads,
  });
}
