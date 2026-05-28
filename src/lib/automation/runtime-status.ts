import type { AutomationJobStatus, AutomationJobType } from "@prisma/client";

import { prisma } from "@/lib/db";
import {
  getAutomationDispatchProvider,
  hasAutomationQueueDispatchSecret,
} from "@/lib/automation/whatsapp-queue-policy";
import { hasInngestEventDispatchConfig } from "@/lib/inngest/events";

type RecentAutomationJob = {
  id: string;
  type: AutomationJobType;
  status: AutomationJobStatus;
  payload: unknown;
  updatedAt: Date;
};

export type AutomationWorkerRuntimeStatus = {
  mode: "inngest" | "cron";
  status: "ready" | "fallback" | "not_ready";
  inngestConfigured: boolean;
  cronFallbackConfigured: boolean;
  lastDispatch: WorkerTimestamp | null;
  lastWorkerRun: WorkerTimestamp | null;
  lastRecoverySweep: WorkerTimestamp | null;
};

export type WorkerTimestamp = {
  at: string;
  source: string | null;
  provider?: string | null;
  status?: string | null;
  jobId?: string;
  jobType?: AutomationJobType;
  reason?: string | null;
};

export async function getAutomationWorkerRuntimeStatus(
  workspaceId: string
): Promise<AutomationWorkerRuntimeStatus> {
  const mode = getAutomationDispatchProvider();
  const inngestConfigured = hasInngestEventDispatchConfig();
  const cronFallbackConfigured = hasAutomationQueueDispatchSecret();
  const recentJobs = await prisma.automationJob.findMany({
    where: { workspaceId },
    orderBy: { updatedAt: "desc" },
    take: 200,
    select: {
      id: true,
      type: true,
      status: true,
      payload: true,
      updatedAt: true,
    },
  });

  return {
    mode,
    status: getWorkerReadiness(mode, inngestConfigured, cronFallbackConfigured),
    inngestConfigured,
    cronFallbackConfigured,
    lastDispatch: findLatestDispatch(recentJobs),
    lastWorkerRun: findLatestWorkerRun(recentJobs),
    lastRecoverySweep: findLatestRecoverySweep(recentJobs),
  };
}

function getWorkerReadiness(
  mode: "inngest" | "cron",
  inngestConfigured: boolean,
  cronFallbackConfigured: boolean
): AutomationWorkerRuntimeStatus["status"] {
  if (mode === "inngest") {
    if (inngestConfigured) {
      return "ready";
    }
    return cronFallbackConfigured ? "fallback" : "not_ready";
  }

  return cronFallbackConfigured ? "ready" : "not_ready";
}

function findLatestDispatch(jobs: RecentAutomationJob[]) {
  const timestamps: WorkerTimestamp[] = [];
  for (const job of jobs) {
    const dispatch = asRecord(asRecord(job.payload).dispatch);
    const at = readString(dispatch.completedAt) || readString(dispatch.attemptedAt);
    if (!at || readString(dispatch.status) === "SKIPPED") {
      continue;
    }

    timestamps.push({
      at,
      source: readString(dispatch.source) || null,
      provider: readString(dispatch.provider) || null,
      status: readString(dispatch.status) || null,
      reason: readString(dispatch.reason) || null,
      jobId: job.id,
      jobType: job.type,
    });
  }

  return sortTimestamps(timestamps)[0] || null;
}

function findLatestWorkerRun(jobs: RecentAutomationJob[]) {
  const timestamps: WorkerTimestamp[] = [];
  for (const job of jobs) {
    const worker = asRecord(asRecord(job.payload).worker);
    const at = readString(worker.processedAt) || job.updatedAt.toISOString();
    if (!at || !readString(worker.source)) {
      continue;
    }

    timestamps.push({
      at,
      source: readString(worker.source) || null,
      status: readString(worker.status) || job.status,
      reason: readString(worker.errorMessage) || null,
      jobId: job.id,
      jobType: job.type,
    });
  }

  return sortTimestamps(timestamps)[0] || null;
}

function findLatestRecoverySweep(jobs: RecentAutomationJob[]) {
  const timestamps: WorkerTimestamp[] = [];
  for (const job of jobs) {
    const worker = asRecord(asRecord(job.payload).worker);
    const source = readString(worker.source);
    if (!source || !isRecoverySweepSource(source)) {
      continue;
    }

    timestamps.push({
      at: readString(worker.processedAt) || job.updatedAt.toISOString(),
      source,
      status: readString(worker.status) || job.status,
      reason: readString(worker.errorMessage) || null,
      jobId: job.id,
      jobType: job.type,
    });
  }

  return sortTimestamps(timestamps)[0] || null;
}

function isRecoverySweepSource(source: string) {
  return (
    source.includes("sweep") ||
    source.includes("cron") ||
    source === "automation_cron_post"
  );
}

function sortTimestamps<T extends { at: string }>(items: T[]) {
  return [...items].sort(
    (left, right) => Date.parse(right.at) - Date.parse(left.at)
  );
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}
