import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const workspaceId = membership.workspaceId;

  // Get dashboard stats
  const [
    totalLeads,
    qualifiedLeads,
    bookedLeads,
    activeSequences,
    recentLeads,
    upcomingBookings,
    statusDistribution,
  ] = await Promise.all([
    prisma.lead.count({ where: { workspaceId } }),
    prisma.lead.count({ where: { workspaceId, status: "QUALIFIED" } }),
    prisma.lead.count({ where: { workspaceId, status: "BOOKED" } }),
    prisma.sequenceEnrollment.count({
      where: { sequence: { workspaceId }, status: "ACTIVE" },
    }),
    prisma.lead.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, whatsappName: true, status: true, score: true, createdAt: true },
    }),
    prisma.booking.findMany({
      where: { workspaceId, startTime: { gte: new Date() }, status: "CONFIRMED" },
      orderBy: { startTime: "asc" },
      take: 5,
      include: { lead: { select: { name: true, whatsappName: true } } },
    }),
    prisma.lead.groupBy({
      by: ["status"],
      where: { workspaceId },
      _count: true,
    }),
  ]);

  return NextResponse.json({
    stats: {
      totalLeads,
      qualifiedLeads,
      bookedLeads,
      activeSequences,
      conversionRate: totalLeads > 0
        ? Math.round((bookedLeads / totalLeads) * 100)
        : 0,
    },
    recentLeads,
    upcomingBookings,
    statusDistribution: statusDistribution.map((s) => ({
      status: s.status,
      count: s._count,
    })),
  });
}
