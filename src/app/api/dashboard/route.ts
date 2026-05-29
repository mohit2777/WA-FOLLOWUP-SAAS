import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAutomationWorkerRuntimeStatus } from "@/lib/automation/runtime-status";
import { MEMORY_FAILURE_SOURCES } from "@/lib/lead-memory-health";
import { isSuperAdminUser } from "@/lib/permissions";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const workspaceId = membership.workspaceId;
  const isSuperAdmin = isSuperAdminUser(user);

  const [
    totalLeads,
    qualifiedLeads,
    bookedLeads,
    activeSequences,
    activeConsultants,
    openHandoffs,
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
    prisma.consultant.count({
      where: { workspaceId, isActive: true },
    }),
    prisma.leadAutomationState.count({
      where: { workspaceId, status: "HANDOFF_REQUIRED" },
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
  const system = isSuperAdmin
    ? await loadDashboardSystemSnapshot(workspaceId, totalLeads)
    : null;

  return NextResponse.json({
    stats: {
      totalLeads,
      qualifiedLeads,
      bookedLeads,
      activeSequences,
      activeConsultants,
      openHandoffs,
      conversionRate: totalLeads > 0
        ? Math.round((bookedLeads / totalLeads) * 100)
        : 0,
    },
    operator: {
      isSuperAdmin,
      workspaceRole: membership.role,
    },
    recentLeads,
    upcomingBookings,
    statusDistribution: statusDistribution.map((s) => ({
      status: s.status,
      count: s._count,
    })),
    system,
  });
}

async function loadDashboardSystemSnapshot(workspaceId: string, totalLeads: number) {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [
    automationJobDistribution,
    staleLeasedJobs,
    agentTraceDistribution,
    recentTechnicalFallbacks,
    providerEventDistribution,
    leadMemoryCount,
    staleLeadMemoryRows,
    recentMemoryFailureCount,
    latestMemoryFailure,
    workerRuntimeStatus,
  ] = await Promise.all([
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
        createdAt: { gte: dayAgo },
      },
    }),
    prisma.providerEvent.groupBy({
      by: ["processStatus"],
      where: { workspaceId },
      _count: true,
    }),
    prisma.leadMemory.count({ where: { workspaceId } }).catch(() => 0),
    prisma.$queryRaw<Array<{ count: number | bigint }>>`
      SELECT COUNT(*)::int AS count
      FROM "LeadMemory"
      WHERE "workspaceId" = ${workspaceId}
        AND "lastInteractionAt" IS NOT NULL
        AND "updatedAt" < "lastInteractionAt"
    `.catch(() => [{ count: 0 }]),
    prisma.leadTimelineEvent.count({
      where: {
        workspaceId,
        type: "NOTE_ADDED",
        source: { in: [...MEMORY_FAILURE_SOURCES] },
        occurredAt: { gte: dayAgo },
      },
    }).catch(() => 0),
    prisma.leadTimelineEvent.findFirst({
      where: {
        workspaceId,
        type: "NOTE_ADDED",
        source: { in: [...MEMORY_FAILURE_SOURCES] },
      },
      orderBy: { occurredAt: "desc" },
      select: {
        leadId: true,
        source: true,
        summary: true,
        occurredAt: true,
      },
    }).catch(() => null),
    getAutomationWorkerRuntimeStatus(workspaceId),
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
  const staleLeadMemoryCount = readQueryCount(staleLeadMemoryRows);
  const missingLeadMemoryCount = Math.max(totalLeads - leadMemoryCount, 0);

  return {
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
    memory: {
      total: leadMemoryCount,
      missing: missingLeadMemoryCount,
      stale: staleLeadMemoryCount,
      failures24h: recentMemoryFailureCount,
      latestFailure: latestMemoryFailure
        ? {
            leadId: latestMemoryFailure.leadId,
            source: latestMemoryFailure.source,
            summary: latestMemoryFailure.summary,
            occurredAt: latestMemoryFailure.occurredAt.toISOString(),
          }
        : null,
    },
    worker: workerRuntimeStatus,
  };
}

function readQueryCount(rows: Array<{ count: number | bigint }>) {
  const value = rows[0]?.count ?? 0;
  return typeof value === "bigint" ? Number(value) : Number(value || 0);
}
