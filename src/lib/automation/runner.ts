import {
  compactPendingInboundMessageJobs,
  completeAutomationJob,
  failAutomationJob,
  leaseAutomationJobsByIds,
  leaseDueAutomationJobs,
  leaseNextDueAutomationJobForLead,
  recoverExpiredAutomationLeases,
} from "@/lib/automation/jobs";
import type { AutomationJob } from "@prisma/client";
import { processAutomationJob } from "@/lib/automation/process";
import { createLogger } from "@/lib/logging";
import {
  getAutomationCandidateScanLimit,
  getAutomationJobBatchSize,
  getAutomationKickLimit,
  getAutomationLeadDrainLimit,
  getAutomationWorkerConcurrency,
} from "@/lib/automation/worker-policy";
import { hasAutomationQueueDispatchSecret } from "@/lib/automation/whatsapp-queue-policy";

const logger = createLogger({ component: "automationRunner" });

async function processLeasedAutomationJobs(input: {
  leasedJobs: AutomationJob[];
  source: string;
  concurrency?: number;
  drainLeadQueue?: boolean;
}) {
  let processed = 0;
  const concurrency = normalizeWorkerConcurrency(input.concurrency);
  const drainLeadQueue = input.drainLeadQueue ?? true;

  // Step 1: Group by workspace, then by lead within each workspace.
  // This ensures fair scheduling — no single workspace can starve others.
  const workspaceQueues = groupJobsByWorkspaceThenLead(input.leasedJobs);

  logger.info("processAutomationJobs.jobsLeased", {
    source: input.source,
    leasedJobCount: input.leasedJobs.length,
    leasedJobIds: input.leasedJobs.map((job) => job.id),
    workspaceCount: workspaceQueues.length,
    concurrency,
    drainLeadQueue,
  });

  // Step 2: Interleave workspace lead-groups in round-robin order.
  // Example: WS-A has [lead1, lead2, lead3], WS-B has [lead4, lead5]
  // Interleaved: [lead1, lead4, lead2, lead5, lead3]
  const interleavedGroups = interleaveWorkspaceGroups(workspaceQueues);

  // Step 3: Process with worker pool (respects concurrency limit).
  let nextGroupIndex = 0;
  async function processNextGroup() {
    for (;;) {
      const groupIndex = nextGroupIndex;
      nextGroupIndex += 1;
      const group = interleavedGroups[groupIndex];
      if (!group) return;

      for (const job of group) {
        processed += await processSingleAutomationJobWithDrain(
          job,
          input.source,
          drainLeadQueue
        );
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, interleavedGroups.length) }, () =>
      processNextGroup()
    )
  );

  return processed;
}

async function processSingleAutomationJobWithDrain(
  job: AutomationJob,
  source: string,
  drainLeadQueue: boolean
) {
  let processed = (await processSingleAutomationJob(job, source)) ? 1 : 0;
  if (!drainLeadQueue || !job.leadId) {
    return processed;
  }

  const drainLimit = getLeadDrainLimit();
  for (let drained = 0; drained < drainLimit; drained += 1) {
    const nextJob = await leaseNextDueAutomationJobForLead({
      workspaceId: job.workspaceId,
      leadId: job.leadId,
    });
    if (!nextJob) {
      break;
    }

    logger.info("processAutomationJobs.drainingLeadQueue", {
      source,
      leadId: job.leadId,
      workspaceId: job.workspaceId,
      jobId: nextJob.id,
      drained: drained + 1,
      drainLimit,
    });
    if (await processSingleAutomationJob(nextJob, source)) {
      processed += 1;
    }
  }

  return processed;
}

async function processSingleAutomationJob(job: AutomationJob, source: string) {
  try {
    await processAutomationJob(job);
    await completeAutomationJob(job.id);
    return true;
  } catch (error) {
    logger.error("processAutomationJobs.jobFailed", error, {
      source,
      jobId: job.id,
      jobType: job.type,
      workspaceId: job.workspaceId,
      leadId: job.leadId,
    });
    await failAutomationJob(job, error);
    return false;
  }
}

/**
 * Groups jobs first by workspace, then by lead within each workspace.
 * Returns an array of workspace queues, where each queue is an array of
 * lead-groups (jobs for the same lead are grouped together).
 */
function groupJobsByWorkspaceThenLead(jobs: AutomationJob[]) {
  const workspaceMap = new Map<string, Map<string, AutomationJob[]>>();

  for (const job of jobs) {
    let leadMap = workspaceMap.get(job.workspaceId);
    if (!leadMap) {
      leadMap = new Map();
      workspaceMap.set(job.workspaceId, leadMap);
    }

    const leadKey = job.leadId || job.id;
    const group = leadMap.get(leadKey) || [];
    group.push(job);
    leadMap.set(leadKey, group);
  }

  // Convert to array of arrays: each workspace is an array of lead-groups
  return Array.from(workspaceMap.values()).map((leadMap) =>
    Array.from(leadMap.values())
  );
}

/**
 * Interleaves lead-groups across workspaces in round-robin order.
 * This prevents workspace starvation: workspace A with 100 jobs won't
 * block workspace B with 5 jobs from being processed.
 *
 * Input:  [[WS-A lead groups...], [WS-B lead groups...], [WS-C lead groups...]]
 * Output: [WS-A[0], WS-B[0], WS-C[0], WS-A[1], WS-B[1], WS-C[1], ...]
 */
function interleaveWorkspaceGroups(
  workspaceQueues: AutomationJob[][][]
) {
  const result: AutomationJob[][] = [];
  const cursors = workspaceQueues.map(() => 0);
  let remaining = true;

  while (remaining) {
    remaining = false;
    for (let wsIndex = 0; wsIndex < workspaceQueues.length; wsIndex++) {
      const groups = workspaceQueues[wsIndex];
      const cursor = cursors[wsIndex];
      if (cursor < groups.length) {
        result.push(groups[cursor]);
        cursors[wsIndex] = cursor + 1;
        if (cursor + 1 < groups.length) {
          remaining = true;
        }
      }
    }
    // Check if any workspace still has groups
    if (!remaining) {
      remaining = cursors.some(
        (cursor, index) => cursor < workspaceQueues[index].length
      );
    }
  }

  return result;
}

function normalizeWorkerConcurrency(value?: number) {
  return getAutomationWorkerConcurrency(process.env, value);
}

function getLeadDrainLimit() {
  return getAutomationLeadDrainLimit();
}

function getAppBaseUrl() {
  const baseUrl =
    process.env.APP_URL || process.env.NEXTAUTH_URL || "http://localhost:3000";
  return baseUrl.replace(/\/$/, "");
}

export async function processDueAutomationJobsBatch(input?: {
  limit?: number;
  leaseMs?: number;
  source?: string;
  concurrency?: number;
}) {
  const limit = input?.limit ?? getAutomationJobBatchSize();
  const leaseMs = input?.leaseMs;
  const source = input?.source || "unspecified";
  const candidateScanLimit = getAutomationCandidateScanLimit(limit);
  const timer = logger.startTimer("processDueAutomationJobsBatch", {
    limit,
    leaseMs: leaseMs ?? null,
    source,
    candidateScanLimit,
  });

  const recovered = await recoverExpiredAutomationLeases({
    limit,
  });
  const compacted = await compactPendingInboundMessageJobs({
    limit: candidateScanLimit,
    source,
  });
  const leasedJobs =
    leaseMs === undefined
      ? await leaseDueAutomationJobs(limit, undefined, candidateScanLimit)
      : await leaseDueAutomationJobs(limit, leaseMs, candidateScanLimit);
  const processed = await processLeasedAutomationJobs({
    leasedJobs,
    source,
    concurrency: input?.concurrency,
  });

  timer.success({
    source,
    recoveredLeaseCount: recovered.recoveredCount,
    supersededInboundJobCount: compacted.supersededCount,
    leasedJobCount: leasedJobs.length,
    processed,
  });

  return {
    recoveredLeaseCount: recovered.recoveredCount,
    supersededInboundJobCount: compacted.supersededCount,
    leasedJobs,
    leasedCount: leasedJobs.length,
    processed,
  };
}

export async function processAutomationJobsByIds(input: {
  jobIds: string[];
  leaseMs?: number;
  source?: string;
  concurrency?: number;
  drainLeadQueue?: boolean;
}) {
  const jobIds = input.jobIds.map((jobId) => jobId.trim()).filter(Boolean);
  const leaseMs = input.leaseMs;
  const source = input.source || "unspecified";
  const timer = logger.startTimer("processAutomationJobsByIds", {
    requestedJobCount: input.jobIds.length,
    jobCount: jobIds.length,
    leaseMs: leaseMs ?? null,
    source,
  });

  const leasedJobs =
    leaseMs === undefined
      ? await leaseAutomationJobsByIds(jobIds)
      : await leaseAutomationJobsByIds(jobIds, leaseMs);
  const processed = await processLeasedAutomationJobs({
    leasedJobs,
    source,
    concurrency: input.concurrency,
    drainLeadQueue: input.drainLeadQueue,
  });

  timer.success({
    source,
    requestedJobCount: input.jobIds.length,
    leasedJobCount: leasedJobs.length,
    processed,
  });

  return {
    leasedJobs,
    leasedCount: leasedJobs.length,
    processed,
  };
}

export async function kickAutomationQueueProcessing(input?: {
  limit?: number;
  concurrency?: number;
  source?: string;
  timeoutMs?: number;
}) {
  if (!hasAutomationQueueDispatchSecret()) {
    const error = new Error(
      "CRON_SECRET is required to kick automation queue processing."
    );
    logger.error("kickAutomationQueueProcessing.misconfigured", error, {
      reason: "missing_cron_secret",
      source: input?.source || "unspecified",
    });
    throw error;
  }
  const cronSecret = process.env.CRON_SECRET!.trim();

  const url = `${getAppBaseUrl()}/api/cron/sequences`;
  const source = input?.source || "unspecified";
  const timeoutMs = Math.max(
    5000,
    Math.min(60000, input?.timeoutMs ?? Number(process.env.AUTOMATION_KICK_TIMEOUT_MS || "45000"))
  );

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cronSecret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        automationOnly: true,
        limit: getAutomationKickLimit(input?.limit),
        concurrency: input?.concurrency ?? getAutomationWorkerConcurrency(),
        source,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      logger.warn("kickAutomationQueueProcessing.failed", {
        source,
        status: response.status,
        body: body.slice(0, 280),
      });
      return false;
    }

    logger.debug("kickAutomationQueueProcessing.requested", {
      source,
      url,
      timeoutMs,
    });

    return true;
  } catch (error) {
    logger.warn("kickAutomationQueueProcessing.error", {
      source,
      error,
    });
    return false;
  }
}
