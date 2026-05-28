import { createLogger } from "@/lib/logging";
import {
  getAutomationKickLimit,
  getAutomationWorkerConcurrency,
} from "@/lib/automation/worker-policy";
import {
  getAutomationQueueDispatchSecret,
  hasAutomationQueueDispatchSecret,
  shouldUseExternalAutomationWorker,
} from "@/lib/automation/whatsapp-queue-policy";

const logger = createLogger({ component: "automationQueueKick" });

function getAppBaseUrl() {
  const baseUrl =
    process.env.APP_URL || process.env.NEXTAUTH_URL || "http://localhost:3000";
  return baseUrl.replace(/\/$/, "");
}

export async function kickAutomationQueueProcessing(input?: {
  jobIds?: string[];
  limit?: number;
  concurrency?: number;
  source?: string;
  timeoutMs?: number;
  deferProcessing?: boolean;
}) {
  const source = input?.source || "unspecified";

  if (shouldUseExternalAutomationWorker()) {
    logger.debug("kickAutomationQueueProcessing.externalWorkerActive", {
      source,
      jobCount: input?.jobIds?.length || 0,
      deferProcessing: input?.deferProcessing === true,
    });
    return true;
  }

  if (!hasAutomationQueueDispatchSecret()) {
    const error = new Error(
      "AUTOMATION_WORKER_SECRET or CRON_SECRET is required to kick automation queue processing."
    );
    logger.error("kickAutomationQueueProcessing.misconfigured", error, {
      reason: "missing_cron_secret",
      source,
    });
    throw error;
  }

  const workerSecret = getAutomationQueueDispatchSecret();
  if (!workerSecret) {
    return false;
  }

  const url = `${getAppBaseUrl()}/api/automation/worker`;
  const timeoutMs = Math.max(
    1000,
    Math.min(
      60000,
      input?.timeoutMs ?? Number(process.env.AUTOMATION_KICK_TIMEOUT_MS || "5000")
    )
  );

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${workerSecret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        jobIds: input?.jobIds || [],
        limit: getAutomationKickLimit(input?.limit),
        concurrency: input?.concurrency ?? getAutomationWorkerConcurrency(),
        source,
        deferProcessing: input?.deferProcessing === true,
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
      deferProcessing: input?.deferProcessing === true,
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
