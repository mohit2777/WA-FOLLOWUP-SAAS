import { NextResponse } from "next/server";

import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { getReliabilityControlRoom } from "@/lib/automation/recovery";
import {
  getAutomationCandidateScanLimit,
  getAutomationJobBatchSize,
  getAutomationLeadDrainLimit,
  getAutomationWorkerConcurrency,
  getAutomationWorkerPollMs,
} from "@/lib/automation/worker-policy";
import { prisma } from "@/lib/db";
import { requireSuperAdminApiAccess } from "@/lib/permissions";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) {
    return superAdminResponse;
  }

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }

  const workspaceId = membership.workspaceId;

  const workerConcurrency = getAutomationWorkerConcurrency();
  const jobBatchSize = getAutomationJobBatchSize();
  const candidateScanLimit = getAutomationCandidateScanLimit(jobBatchSize);

  const [
    recovery,
    recentCompletedCount,
    runningTraceCount,
  ] =
    await Promise.all([
      getReliabilityControlRoom(workspaceId),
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
    ]);
  const hasDeadLetters = recovery.queue.totals.deadLetter > 0;
  const isReplySlaDegraded = recovery.latency.slaStatus === "degraded";
  const deadLettersByType = Object.fromEntries(
    recovery.queue.byType
      .filter((row) => row.deadLetter > 0)
      .map((row) => [row.type, row.deadLetter])
  );

  return NextResponse.json({
    status: hasDeadLetters || isReplySlaDegraded ? "degraded" : "healthy",
    workspaceId,
    worker: {
      mode: recovery.worker.mode,
      status: recovery.worker.status,
      appWorkerConfigured: recovery.worker.appWorkerConfigured,
      cronFallbackConfigured: recovery.worker.cronFallbackConfigured,
      lastDispatch: recovery.worker.lastDispatch,
      lastWorkerRun: recovery.worker.lastWorkerRun,
      lastRecoverySweep: recovery.worker.lastRecoverySweep,
      activeSlots: recovery.queue.totals.leased,
      runningAgentTurns: runningTraceCount,
      configuredSlots: workerConcurrency,
      jobBatchSize,
      candidateScanLimit,
      leadDrainLimit: getAutomationLeadDrainLimit(),
      pollMs: getAutomationWorkerPollMs(),
      replySlaMs: recovery.latency.replySlaMs,
    },
    queue: {
      pending: recovery.queue.totals.pending,
      leased: recovery.queue.totals.leased,
      completedLastHour: recentCompletedCount,
      deadLetters: recovery.queue.totals.deadLetter,
      deadLettersByType,
      oldestPendingAgeMinutes:
        recovery.queue.oldestDuePending?.oldestPendingAgeMinutes ?? null,
    },
    latency: {
      sampleSize: recovery.latency.sampleSize,
      p95ReplyMs: recovery.latency.p95ReplyMs,
      slaStatus: isReplySlaDegraded ? "degraded" : "ok",
    },
    recentFailures: recovery.deadLetters.slice(0, 5).map((job) => ({
      id: job.id,
      type: job.type,
      leadId: job.lead?.id || null,
      lastError: job.lastError,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      updatedAt: job.updatedAt,
      createdAt: job.createdAt,
    })),
    timestamp: new Date().toISOString(),
  });
}
