import { Prisma, type AutomationJob, type AutomationJobType } from "@prisma/client";

import { prisma } from "@/lib/db";
import { kickAutomationQueueProcessing } from "@/lib/automation/queue-kick";
import {
  getAutomationDispatchProvider,
  hasAutomationQueueDispatchSecret,
  type AutomationDispatchProvider,
} from "@/lib/automation/whatsapp-queue-policy";
import {
  dispatchQueuedAutomationJobsWithInngest,
  hasInngestEventDispatchConfig,
} from "@/lib/inngest/events";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "automationDispatch" });

type DispatchProvider = "inngest" | "cron" | "none";
type DispatchStatus = "DISPATCHED" | "FALLBACK_DISPATCHED" | "FAILED" | "SKIPPED";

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
      fallbackUsed: false,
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

  if (selectedProvider === "inngest") {
    if (hasInngestEventDispatchConfig()) {
      try {
        await dispatchQueuedAutomationJobsWithInngest({
          source: input.source,
          jobs: dueJobs.map(toQueuedJob),
        });
        await markDispatchMetadata({
          jobs: dueJobs.map((item) => item.job),
          source: input.source,
          selectedProvider,
          provider: "inngest",
          status: "DISPATCHED",
          reason: null,
          fallbackUsed: false,
          attemptedAt,
        });

        return buildBatchResult({
          selectedProvider,
          provider: "inngest",
          dispatched: true,
          fallbackUsed: false,
          reason: null,
          attemptedAt,
          inputJobCount: input.jobs.length,
          dispatchedJobs: dueJobs.map((item) => item.job),
          skippedJobs: skippedJobs.map((item) => item.job),
        });
      } catch (error) {
        logger.warn("dispatchAutomationJobsImmediately.inngestFailed", {
          source: input.source,
          jobIds: dueJobs.map((item) => item.job.id),
          error,
        });

        return dispatchThroughCronFallback({
          jobs: dueJobs.map((item) => item.job),
          skippedJobs: skippedJobs.map((item) => item.job),
          source: input.source,
          selectedProvider,
          attemptedAt,
          reason: "inngest_dispatch_failed",
          cronTimeoutMs: input.cronTimeoutMs,
          inputJobCount: input.jobs.length,
        });
      }
    }

    return dispatchThroughCronFallback({
      jobs: dueJobs.map((item) => item.job),
      skippedJobs: skippedJobs.map((item) => item.job),
      source: input.source,
      selectedProvider,
      attemptedAt,
      reason: "missing_inngest_config",
      cronTimeoutMs: input.cronTimeoutMs,
      inputJobCount: input.jobs.length,
    });
  }

  return dispatchThroughCronFallback({
    jobs: dueJobs.map((item) => item.job),
    skippedJobs: skippedJobs.map((item) => item.job),
    source: input.source,
    selectedProvider,
    attemptedAt,
    reason: null,
    cronTimeoutMs: input.cronTimeoutMs,
    inputJobCount: input.jobs.length,
  });
}

export function shouldDispatchAutomationJobNow(
  job: Pick<AutomationJob, "status" | "runAt">
) {
  return job.status === "PENDING" && job.runAt.getTime() <= Date.now();
}

function toQueuedJob(input: {
  job: DispatchableAutomationJob;
  traceId?: string | null;
  providerEventId?: string | null;
  inboundExternalMessageId?: string | null;
}) {
  return {
    jobId: input.job.id,
    workspaceId: input.job.workspaceId,
    leadId: input.job.leadId || null,
    type: input.job.type as AutomationJobType,
    traceId: input.traceId || null,
    providerEventId: input.providerEventId || null,
    inboundExternalMessageId: input.inboundExternalMessageId || null,
  };
}

async function dispatchThroughCronFallback(input: {
  jobs: DispatchableAutomationJob[];
  skippedJobs: DispatchableAutomationJob[];
  source: string;
  selectedProvider: AutomationDispatchProvider;
  attemptedAt: Date;
  reason: string | null;
  cronTimeoutMs?: number;
  inputJobCount: number;
}): Promise<AutomationImmediateDispatchBatchResult> {
  const fallbackUsed = input.selectedProvider === "inngest";

  if (!hasAutomationQueueDispatchSecret()) {
    const reason = input.reason || "missing_cron_secret";
    await markDispatchMetadata({
      jobs: input.jobs,
      source: input.source,
      selectedProvider: input.selectedProvider,
      provider: "none",
      status: "FAILED",
      reason,
      fallbackUsed,
      attemptedAt: input.attemptedAt,
    });

    return buildBatchResult({
      selectedProvider: input.selectedProvider,
      provider: "none",
      dispatched: false,
      fallbackUsed,
      reason,
      attemptedAt: input.attemptedAt,
      inputJobCount: input.inputJobCount,
      dispatchedJobs: [],
      skippedJobs: input.skippedJobs,
    });
  }

  const kicked = await kickAutomationQueueProcessing({
    limit: input.jobs.length,
    source: input.source,
    timeoutMs: input.cronTimeoutMs,
  });
  const reason = kicked ? input.reason : input.reason || "cron_kick_failed";
  await markDispatchMetadata({
    jobs: input.jobs,
    source: input.source,
    selectedProvider: input.selectedProvider,
    provider: kicked ? "cron" : "none",
    status: kicked
      ? fallbackUsed
        ? "FALLBACK_DISPATCHED"
        : "DISPATCHED"
      : "FAILED",
    reason,
    fallbackUsed,
    attemptedAt: input.attemptedAt,
  });

  return buildBatchResult({
    selectedProvider: input.selectedProvider,
    provider: kicked ? "cron" : "none",
    dispatched: kicked,
    fallbackUsed,
    reason: kicked ? reason : reason || "cron_kick_failed",
    attemptedAt: input.attemptedAt,
    inputJobCount: input.inputJobCount,
    dispatchedJobs: kicked ? input.jobs : [],
    skippedJobs: input.skippedJobs,
  });
}

function buildBatchResult(input: {
  selectedProvider: AutomationDispatchProvider;
  provider: DispatchProvider;
  dispatched: boolean;
  fallbackUsed: boolean;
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
    fallbackUsed: input.fallbackUsed,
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
  fallbackUsed: boolean;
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
                fallbackUsed: input.fallbackUsed,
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
