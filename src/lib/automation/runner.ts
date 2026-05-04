import { completeAutomationJob, failAutomationJob, leaseDueAutomationJobs } from "@/lib/automation/jobs";
import { processAutomationJob } from "@/lib/automation/process";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "automationRunner" });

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
  let processed = 0;

  logger.info("processDueAutomationJobsBatch.jobsLeased", {
    source,
    leasedJobCount: leasedJobs.length,
    leasedJobIds: leasedJobs.map((job) => job.id),
  });

  for (const job of leasedJobs) {
    try {
      await processAutomationJob(job);
      await completeAutomationJob(job.id);
      processed += 1;
    } catch (error) {
      logger.error("processDueAutomationJobsBatch.jobFailed", error, {
        source,
        jobId: job.id,
        jobType: job.type,
        workspaceId: job.workspaceId,
        leadId: job.leadId,
      });
      await failAutomationJob(job, error);
    }
  }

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

export function kickAutomationQueueProcessing(input?: {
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

  void fetch(url, {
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
  })
    .then(async (response) => {
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        logger.warn("kickAutomationQueueProcessing.failed", {
          source,
          status: response.status,
          body: body.slice(0, 280),
        });
        return;
      }

      logger.debug("kickAutomationQueueProcessing.requested", {
        source,
        url,
        timeoutMs,
      });
    })
    .catch((error) => {
      logger.warn("kickAutomationQueueProcessing.error", {
        source,
        error,
      });
    });

  return true;
}
