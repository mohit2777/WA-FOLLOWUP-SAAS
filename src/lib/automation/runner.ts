import {
  completeAutomationJob,
  failAutomationJob,
  leaseAutomationJobsByIds,
  leaseDueAutomationJobs,
} from "@/lib/automation/jobs";
import type { AutomationJob } from "@prisma/client";
import { processAutomationJob } from "@/lib/automation/process";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "automationRunner" });

async function processLeasedAutomationJobs(input: {
  leasedJobs: AutomationJob[];
  source: string;
}) {
  let processed = 0;

  logger.info("processAutomationJobs.jobsLeased", {
    source: input.source,
    leasedJobCount: input.leasedJobs.length,
    leasedJobIds: input.leasedJobs.map((job) => job.id),
  });

  for (const job of input.leasedJobs) {
    try {
      await processAutomationJob(job);
      await completeAutomationJob(job.id);
      processed += 1;
    } catch (error) {
      logger.error("processAutomationJobs.jobFailed", error, {
        source: input.source,
        jobId: job.id,
        jobType: job.type,
        workspaceId: job.workspaceId,
        leadId: job.leadId,
      });
      await failAutomationJob(job, error);
    }
  }

  return processed;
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
}) {
  const limit = input?.limit ?? 10;
  const leaseMs = input?.leaseMs;
  const source = input?.source || "unspecified";
  const timer = logger.startTimer("processDueAutomationJobsBatch", {
    limit,
    leaseMs: leaseMs ?? null,
    source,
  });

  const leasedJobs =
    leaseMs === undefined
      ? await leaseDueAutomationJobs(limit)
      : await leaseDueAutomationJobs(limit, leaseMs);
  const processed = await processLeasedAutomationJobs({ leasedJobs, source });

  timer.success({
    source,
    leasedJobCount: leasedJobs.length,
    processed,
  });

  return {
    leasedJobs,
    leasedCount: leasedJobs.length,
    processed,
  };
}

export async function processAutomationJobsByIds(input: {
  jobIds: string[];
  leaseMs?: number;
  source?: string;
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
  const processed = await processLeasedAutomationJobs({ leasedJobs, source });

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
        limit: input?.limit ?? 1,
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
