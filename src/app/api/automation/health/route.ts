import { NextResponse } from "next/server";

import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { getDeadLetterSummary } from "@/lib/automation/jobs";
import {
  getAutomationCandidateScanLimit,
  getAutomationJobBatchSize,
  getAutomationLeadDrainLimit,
  getAutomationWorkerConcurrency,
  getAutomationWorkerPollMs,
  getWhatsAppReplySlaMs,
} from "@/lib/automation/worker-policy";
import { prisma } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }

  const workspaceId = membership.workspaceId;

  const replySlaMs = getWhatsAppReplySlaMs();
  const workerConcurrency = getAutomationWorkerConcurrency();
  const jobBatchSize = getAutomationJobBatchSize();
  const candidateScanLimit = getAutomationCandidateScanLimit(jobBatchSize);

  const [
    deadLetterSummary,
    leasedCount,
    recentCompletedCount,
    runningTraceCount,
    recentCompletedTraces,
  ] =
    await Promise.all([
      getDeadLetterSummary(workspaceId),
      prisma.automationJob.count({
        where: { workspaceId, status: "LEASED" },
      }),
      prisma.automationJob.count({
        where: {
          workspaceId,
          status: "SUCCEEDED",
          updatedAt: {
            gte: new Date(Date.now() - 60 * 60 * 1000), // last hour
          },
        },
      }),
      prisma.agentTurnTrace.count({
        where: { workspaceId, status: "RUNNING" },
      }),
      prisma.agentTurnTrace.findMany({
        where: {
          workspaceId,
          status: "SUCCEEDED",
          startedAt: { not: null },
          completedAt: {
            gte: new Date(Date.now() - 60 * 60 * 1000),
          },
        },
        select: { startedAt: true, completedAt: true },
        orderBy: { completedAt: "desc" },
        take: 100,
      }),
    ]);
  const replyDurationsMs = recentCompletedTraces
    .map((trace) =>
      trace.startedAt && trace.completedAt
        ? trace.completedAt.getTime() - trace.startedAt.getTime()
        : null
    )
    .filter((duration): duration is number => duration !== null && duration >= 0)
    .sort((left, right) => left - right);
  const p95ReplyMs =
    replyDurationsMs.length > 0
      ? replyDurationsMs[Math.ceil(replyDurationsMs.length * 0.95) - 1]
      : null;
  const hasDeadLetters = deadLetterSummary.totalDeadLetters > 0;
  const isReplySlaDegraded = p95ReplyMs !== null && p95ReplyMs > replySlaMs;

  return NextResponse.json({
    status: hasDeadLetters || isReplySlaDegraded ? "degraded" : "healthy",
    workspaceId,
    worker: {
      activeSlots: leasedCount,
      runningAgentTurns: runningTraceCount,
      configuredSlots: workerConcurrency,
      jobBatchSize,
      candidateScanLimit,
      leadDrainLimit: getAutomationLeadDrainLimit(),
      pollMs: getAutomationWorkerPollMs(),
      replySlaMs,
    },
    queue: {
      pending: deadLetterSummary.pendingJobCount,
      leased: leasedCount,
      completedLastHour: recentCompletedCount,
      deadLetters: deadLetterSummary.totalDeadLetters,
      deadLettersByType: deadLetterSummary.deadLettersByType,
      oldestPendingAgeMinutes: deadLetterSummary.oldestPendingAgeMinutes,
    },
    latency: {
      sampleSize: replyDurationsMs.length,
      p95ReplyMs,
      slaStatus: isReplySlaDegraded ? "degraded" : "ok",
    },
    recentFailures: deadLetterSummary.recentDeadLetters,
    timestamp: new Date().toISOString(),
  });
}
