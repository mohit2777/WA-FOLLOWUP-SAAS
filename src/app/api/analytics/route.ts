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
    leadsByStatus: leadsByStatus.map((s) => ({
      status: s.status,
      count: s._count._all,
    })),
    recentLeads,
  });
}
