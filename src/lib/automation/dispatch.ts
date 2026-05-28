import { Prisma, type AutomationJob } from "@prisma/client";

import { kickAutomationQueueProcessing } from "@/lib/automation/queue-kick";
import {
  getAutomationDispatchProvider,
  hasAutomationQueueDispatchSecret,
  type AutomationDispatchProvider,
} from "@/lib/automation/whatsapp-queue-policy";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "automationDispatch" });

type DispatchProvider = "app_worker" | "none";
type DispatchStatus = "DISPATCHED" | "FAILED" | "SKIPPED";
type DispatchTransport = "http_worker" | "after_response";

export type DispatchableAutomationJob = Pick<
  AutomationJob,
  "id" | "workspaceId" | "leadId" | "type" | "status" | "runAt"
>;

export type AutomationImmediateDispatchResult = {
  provider: DispatchProvider;
  dispatched: boolean;
  fallbackUsed: boolean;
  reason: string | null;
};

export type AutomationImmediateDispatchBatchResult =
  AutomationImmediateDispatchResult & {
    selectedProvider: AutomationDispatchProvider;
    jobCount: number;
    dispatchedJobIds: string[];
    skippedJobIds: string[];
    attemptedAt: string;
  };

export async function dispatchAutomationJobImmediately(input: {
  job: DispatchableAutomationJob;
  source: string;
  traceId?: string | null;
  providerEventId?: string | null;
  inboundExternalMessageId?: string | null;
  cronTimeoutMs?: number;
}): Promise<AutomationImmediateDispatchResult> {
  const result = await dispatchAutomationJobsImmediately({
    source: input.source,
    cronTimeoutMs: input.cronTimeoutMs,
    jobs: [
      {
        job: input.job,
        traceId: input.traceId,
        providerEventId: input.providerEventId,
        inboundExternalMessageId: input.inboundExternalMessageId,
      },
    ],
  });

  return {
    provider: result.provider,
    dispatched: result.dispatched,
    fallbackUsed: result.fallbackUsed,
    reason: result.reason,
  };
}

export async function dispatchAutomationJobsImmediately(input: {
  jobs: Array<{
    job: DispatchableAutomationJob;
    traceId?: string | null;
    providerEventId?: string | null;
    inboundExternalMessageId?: string | null;
  }>;
  source: string;
  cronTimeoutMs?: number;
}): Promise<AutomationImmediateDispatchBatchResult> {
  const selectedProvider = getAutomationDispatchProvider();
  const attemptedAt = new Date();
  const dueJobs = input.jobs.filter((item) => shouldDispatchAutomationJobNow(item.job));
  const skippedJobs = input.jobs.filter(
    (item) => !shouldDispatchAutomationJobNow(item.job)
  );

  if (skippedJobs.length > 0) {
    await markDispatchMetadata({
      jobs: skippedJobs.map((item) => item.job),
      source: input.source,
      selectedProvider,
      provider: "none",
      status: "SKIPPED",
      reason: "job_not_due",
      attemptedAt,
    });
  }

  if (dueJobs.length === 0) {
    return {
      selectedProvider,
      provider: "none",
      dispatched: false,
      fallbackUsed: false,
      reason: skippedJobs.length > 0 ? "job_not_due" : "no_jobs",
      jobCount: input.jobs.length,
      dispatchedJobIds: [],
      skippedJobIds: skippedJobs.map((item) => item.job.id),
      attemptedAt: attemptedAt.toISOString(),
    };
  }

  if (!hasAutomationQueueDispatchSecret()) {
    await markDispatchMetadata({
      jobs: dueJobs.map((item) => item.job),
      source: input.source,
      selectedProvider,
      provider: "none",
      status: "FAILED",
      reason: "missing_worker_secret",
      attemptedAt,
    });

    return buildBatchResult({
      selectedProvider,
      provider: "none",
      dispatched: false,
      reason: "missing_worker_secret",
      attemptedAt,
      inputJobCount: input.jobs.length,
      dispatchedJobs: [],
      skippedJobs: skippedJobs.map((item) => item.job),
    });
  }

  const jobIds = dueJobs.map((item) => item.job.id);
  const kicked = await kickAutomationQueueProcessing({
    jobIds,
    limit: jobIds.length,
    source: input.source,
    timeoutMs: input.cronTimeoutMs,
  });
  const reason = kicked ? null : "worker_kick_failed";

  await markDispatchMetadata({
    jobs: dueJobs.map((item) => item.job),
    source: input.source,
    selectedProvider,
    provider: kicked ? "app_worker" : "none",
    status: kicked ? "DISPATCHED" : "FAILED",
    reason,
    attemptedAt,
  });

  if (!kicked) {
    logger.warn("dispatchAutomationJobsImmediately.workerKickFailed", {
      source: input.source,
      jobIds,
    });
  }

  return buildBatchResult({
    selectedProvider,
    provider: kicked ? "app_worker" : "none",
    dispatched: kicked,
    reason,
    attemptedAt,
    inputJobCount: input.jobs.length,
    dispatchedJobs: kicked ? dueJobs.map((item) => item.job) : [],
    skippedJobs: skippedJobs.map((item) => item.job),
  });
}

export async function dispatchAutomationJobsAfterResponse(input: {
  jobs: Array<{
    job: DispatchableAutomationJob;
    traceId?: string | null;
    providerEventId?: string | null;
    inboundExternalMessageId?: string | null;
  }>;
  source: string;
  schedule: (callback: () => Promise<void>) => void;
  run: (jobIds: string[]) => Promise<boolean | void>;
}): Promise<AutomationImmediateDispatchBatchResult> {
  const selectedProvider = getAutomationDispatchProvider();
  const attemptedAt = new Date();
  const dueJobs = input.jobs.filter((item) => shouldDispatchAutomationJobNow(item.job));
  const skippedJobs = input.jobs.filter(
    (item) => !shouldDispatchAutomationJobNow(item.job)
  );

  if (skippedJobs.length > 0) {
    await markDispatchMetadata({
      jobs: skippedJobs.map((item) => item.job),
      source: input.source,
      selectedProvider,
      provider: "none",
      status: "SKIPPED",
      reason: "job_not_due",
      transport: "after_response",
      attemptedAt,
    });
  }

  if (dueJobs.length === 0) {
    return {
      selectedProvider,
      provider: "none",
      dispatched: false,
      fallbackUsed: false,
      reason: skippedJobs.length > 0 ? "job_not_due" : "no_jobs",
      jobCount: input.jobs.length,
      dispatchedJobIds: [],
      skippedJobIds: skippedJobs.map((item) => item.job.id),
      attemptedAt: attemptedAt.toISOString(),
    };
  }

  const jobIds = dueJobs.map((item) => item.job.id);
  try {
    input.schedule(async () => {
      try {
        const runResult = await input.run(jobIds);
        if (runResult === false) {
          await markDispatchMetadata({
            jobs: dueJobs.map((item) => item.job),
            source: input.source,
            selectedProvider,
            provider: "none",
            status: "FAILED",
            reason: "after_response_worker_kick_failed",
            transport: "after_response",
            attemptedAt: new Date(),
          });
          logger.warn("dispatchAutomationJobsAfterResponse.workerKickFailed", {
            source: input.source,
            jobIds,
          });
        }
      } catch (error) {
        await markDispatchMetadata({
          jobs: dueJobs.map((item) => item.job),
          source: input.source,
          selectedProvider,
          provider: "none",
          status: "FAILED",
          reason: "after_response_run_failed",
          transport: "after_response",
          attemptedAt: new Date(),
        });
        logger.warn("dispatchAutomationJobsAfterResponse.runFailed", {
          source: input.source,
          jobIds,
          error,
        });
      }
    });
  } catch (error) {
    await markDispatchMetadata({
      jobs: dueJobs.map((item) => item.job),
      source: input.source,
      selectedProvider,
      provider: "none",
      status: "FAILED",
      reason: "after_response_schedule_failed",
      transport: "after_response",
      attemptedAt,
    });
    logger.warn("dispatchAutomationJobsAfterResponse.scheduleFailed", {
      source: input.source,
      jobIds,
      error,
    });
    return buildBatchResult({
      selectedProvider,
      provider: "none",
      dispatched: false,
      reason: "after_response_schedule_failed",
      attemptedAt,
      inputJobCount: input.jobs.length,
      dispatchedJobs: [],
      skippedJobs: skippedJobs.map((item) => item.job),
    });
  }

  await markDispatchMetadata({
    jobs: dueJobs.map((item) => item.job),
    source: input.source,
    selectedProvider,
    provider: "app_worker",
    status: "DISPATCHED",
    reason: null,
    transport: "after_response",
    attemptedAt,
  });

  return buildBatchResult({
    selectedProvider,
    provider: "app_worker",
    dispatched: true,
    reason: null,
    attemptedAt,
    inputJobCount: input.jobs.length,
    dispatchedJobs: dueJobs.map((item) => item.job),
    skippedJobs: skippedJobs.map((item) => item.job),
  });
}

export function shouldDispatchAutomationJobNow(
  job: Pick<AutomationJob, "status" | "runAt">
) {
  return job.status === "PENDING" && job.runAt.getTime() <= Date.now();
}

function buildBatchResult(input: {
  selectedProvider: AutomationDispatchProvider;
  provider: DispatchProvider;
  dispatched: boolean;
  reason: string | null;
  attemptedAt: Date;
  inputJobCount: number;
  dispatchedJobs: DispatchableAutomationJob[];
  skippedJobs: DispatchableAutomationJob[];
}): AutomationImmediateDispatchBatchResult {
  return {
    selectedProvider: input.selectedProvider,
    provider: input.provider,
    dispatched: input.dispatched,
    fallbackUsed: false,
    reason: input.reason,
    jobCount: input.inputJobCount,
    dispatchedJobIds: input.dispatchedJobs.map((job) => job.id),
    skippedJobIds: input.skippedJobs.map((job) => job.id),
    attemptedAt: input.attemptedAt.toISOString(),
  };
}

async function markDispatchMetadata(input: {
  jobs: DispatchableAutomationJob[];
  source: string;
  selectedProvider: AutomationDispatchProvider;
  provider: DispatchProvider;
  status: DispatchStatus;
  reason: string | null;
  transport?: DispatchTransport;
  attemptedAt: Date;
}) {
  try {
    if (input.jobs.length === 0) {
      return;
    }

    const rows = await prisma.automationJob.findMany({
      where: { id: { in: input.jobs.map((job) => job.id) } },
      select: { id: true, payload: true },
    });
    const payloadByJobId = new Map(rows.map((row) => [row.id, row.payload]));
    const completedAt = new Date();

    await Promise.all(
      input.jobs.map((job) => {
        const payload = asPayloadRecord(payloadByJobId.get(job.id));
        return prisma.automationJob.update({
          where: { id: job.id },
          data: {
            payload: {
              ...payload,
              dispatch: {
                ...asPayloadRecord(payload.dispatch),
                source: input.source,
                selectedProvider: input.selectedProvider,
                provider: input.provider,
                status: input.status,
                transport: input.transport || "http_worker",
                fallbackUsed: false,
                reason: input.reason,
                attemptedAt: input.attemptedAt.toISOString(),
                completedAt: completedAt.toISOString(),
              },
            } satisfies Prisma.InputJsonValue,
          },
        });
      })
    );
  } catch (error) {
    logger.warn("dispatchAutomationJobsImmediately.metadataUpdateFailed", {
      source: input.source,
      jobIds: input.jobs.map((job) => job.id),
      error,
    });
  }
}

function asPayloadRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
