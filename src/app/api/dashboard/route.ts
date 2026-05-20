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
    automationJobDistribution,
    staleLeasedJobs,
    agentTraceDistribution,
    recentTechnicalFallbacks,
    providerEventDistribution,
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
    prisma.automationJob.groupBy({
      by: ["status"],
      where: { workspaceId },
      _count: true,
    }),
    prisma.automationJob.count({
      where: {
        workspaceId,
        status: "LEASED",
        leaseExpiresAt: { lte: new Date() },
      },
    }),
    prisma.agentTurnTrace.groupBy({
      by: ["status"],
      where: { workspaceId },
      _count: true,
    }),
    prisma.agentTurnTrace.count({
      where: {
        workspaceId,
        usedTechnicalFallback: true,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    }),
    prisma.providerEvent.groupBy({
      by: ["processStatus"],
      where: { workspaceId },
      _count: true,
    }),
  ]);
  const automationCounts = Object.fromEntries(
    automationJobDistribution.map((item) => [item.status, item._count])
  );
  const traceCounts = Object.fromEntries(
    agentTraceDistribution.map((item) => [item.status, item._count])
  );
  const providerEventCounts = Object.fromEntries(
    providerEventDistribution.map((item) => [item.processStatus, item._count])
  );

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
    system: {
      generatedAt: new Date().toISOString(),
      queue: {
        pending: automationCounts.PENDING || 0,
        running: automationCounts.LEASED || 0,
        cancelled: automationCounts.CANCELLED || 0,
        failed: automationCounts.FAILED || 0,
        deadLetter: automationCounts.DEAD_LETTER || 0,
        staleLeases: staleLeasedJobs,
      },
      ai: {
        queued: traceCounts.QUEUED || 0,
        running: traceCounts.RUNNING || 0,
        failed: traceCounts.FAILED || 0,
        recentTechnicalFallbacks,
      },
      providerEvents: {
        pending: providerEventCounts.PENDING || 0,
        failed: providerEventCounts.FAILED || 0,
      },
    },
  });
}
