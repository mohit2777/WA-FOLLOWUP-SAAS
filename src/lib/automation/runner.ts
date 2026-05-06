import {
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

const logger = createLogger({ component: "automationRunner" });

async function processLeasedAutomationJobs(input: {
  leasedJobs: AutomationJob[];
  source: string;
  concurrency?: number;
}) {
  let processed = 0;
  const concurrency = normalizeWorkerConcurrency(input.concurrency);
  const groupedJobs = groupJobsByLead(input.leasedJobs);

  logger.info("processAutomationJobs.jobsLeased", {
    source: input.source,
    leasedJobCount: input.leasedJobs.length,
    leasedJobIds: input.leasedJobs.map((job) => job.id),
    jobGroupCount: groupedJobs.length,
    concurrency,
  });

  let nextGroupIndex = 0;
  async function processNextGroup() {
    for (;;) {
      const group = groupedJobs[nextGroupIndex];
      nextGroupIndex += 1;
      if (!group) {
        return;
      }

      for (const job of group) {
        processed += await processSingleAutomationJobWithDrain(
          job,
          input.source
        );
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, groupedJobs.length) }, () =>
      processNextGroup()
    )
  );

  return processed;
}

async function processSingleAutomationJobWithDrain(
  job: AutomationJob,
  source: string
) {
  let processed = (await processSingleAutomationJob(job, source)) ? 1 : 0;
  if (!job.leadId) {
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

function groupJobsByLead(jobs: AutomationJob[]) {
  const groups = new Map<string, AutomationJob[]>();
  for (const job of jobs) {
    const key = job.leadId
      ? `${job.workspaceId}:${job.leadId}`
      : `${job.workspaceId}:${job.id}`;
    const group = groups.get(key) || [];
    group.push(job);
    groups.set(key, group);
  }

  return Array.from(groups.values());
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
    leasedJobCount: leasedJobs.length,
    processed,
  });

  return {
    recoveredLeaseCount: recovered.recoveredCount,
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
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    logger.warn("kickAutomationQueueProcessing.skipped", {
      reason: "missing_cron_secret",
      source: input?.source || "unspecified",
    });
    return false;
  }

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
