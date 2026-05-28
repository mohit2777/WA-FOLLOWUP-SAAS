import { Prisma, type AutomationJob, type AutomationJobType } from "@prisma/client";

import { recordAgentTurnTraceFailed } from "@/lib/ai/turn-trace";
import { recordLeadTimelineEvent } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { getAutomationCandidateScanLimit } from "@/lib/automation/worker-policy";

const DEFAULT_LEASE_MS = 90 * 1000;
const logger = createLogger({ component: "automationJobs" });

function readProviderEventIdFromJob(job: AutomationJob) {
  const payload = (job.payload || {}) as Record<string, unknown>;
  return typeof payload.providerEventId === "string"
    ? payload.providerEventId
    : null;
}

function readTraceIdFromJob(job: AutomationJob) {
  const payload = (job.payload || {}) as Record<string, unknown>;
  return typeof payload.traceId === "string" ? payload.traceId : null;
}

function buildLeadJobKey(job: Pick<AutomationJob, "workspaceId" | "leadId">) {
  return `${job.workspaceId}:${job.leadId || "no-lead"}`;
}

async function hasActiveLeaseForSameLead(job: AutomationJob, now: Date) {
  if (!job.leadId) {
    return false;
  }

  const activeLeaseCount = await prisma.automationJob.count({
    where: {
      workspaceId: job.workspaceId,
      leadId: job.leadId,
      status: "LEASED",
      leaseExpiresAt: { gt: now },
      NOT: { id: job.id },
    },
  });

  return activeLeaseCount > 0;
}

async function markInboundJobsSuperseded(input: {
  jobs: AutomationJob[];
  supersededByJobId?: string | null;
  supersededByTraceId?: string | null;
  reason: string;
  source: string;
}) {
  const jobs = input.jobs.filter((job) => job.type === "PROCESS_INBOUND_MESSAGE");
  if (jobs.length === 0) {
    return { supersededCount: 0, supersededJobIds: [] as string[] };
  }

  const now = new Date();
  const supersededJobIds = jobs.map((job) => job.id);
  const traceIds = jobs
    .map(readTraceIdFromJob)
    .filter((traceId): traceId is string => Boolean(traceId));
  const providerEventIds = jobs
    .map(readProviderEventIdFromJob)
    .filter((eventId): eventId is string => Boolean(eventId));
  const supersededPayload = {
    mode: "SUPERSEDED_BY_NEWER_INBOUND",
    reason: input.reason,
    source: input.source,
    supersededByJobId: input.supersededByJobId || null,
    supersededByTraceId: input.supersededByTraceId || null,
    supersededJobCount: supersededJobIds.length,
    supersededAt: now.toISOString(),
  };

  await prisma.automationJob.updateMany({
    where: {
      id: { in: supersededJobIds },
      type: "PROCESS_INBOUND_MESSAGE",
      status: { in: ["PENDING", "LEASED"] },
    },
    data: {
      status: "SUCCEEDED",
      leaseExpiresAt: null,
      lastError: null,
    },
  });

  if (traceIds.length > 0) {
    await prisma.agentTurnTrace
      .updateMany({
        where: {
          id: { in: traceIds },
          status: { in: ["QUEUED", "RUNNING"] },
        },
        data: {
          status: "SUCCEEDED",
          completedAt: now,
          errorStage: null,
          errorMessage: null,
          finalPayload: supersededPayload,
          diagnostics: {
            superseded: true,
            ...supersededPayload,
          },
        },
      })
      .catch((error) => {
        logger.warn("markInboundJobsSuperseded.traceBulkUpdateFailed", {
          traceCount: traceIds.length,
          error,
        });
      });
  }

  if (providerEventIds.length > 0) {
    await prisma.providerEvent
      .updateMany({
        where: {
          id: { in: providerEventIds },
          processStatus: "PENDING",
        },
        data: {
          processStatus: "PROCESSED",
          processedAt: now,
          error: null,
        },
      })
      .catch((error) => {
        logger.warn("markInboundJobsSuperseded.providerEventBulkUpdateFailed", {
          providerEventCount: providerEventIds.length,
          error,
        });
      });
  }

  logger.info("markInboundJobsSuperseded.completed", {
    supersededCount: supersededJobIds.length,
    supersededJobIds: supersededJobIds.slice(0, 25),
    supersededByJobId: input.supersededByJobId || null,
    reason: input.reason,
    source: input.source,
  });

  return {
    supersededCount: supersededJobIds.length,
    supersededJobIds,
  };
}

export async function supersedePendingInboundMessageJobsForLead(input: {
  workspaceId: string;
  leadId: string;
  keepJobId?: string | null;
  keepTraceId?: string | null;
  reason?: string;
  source?: string;
  limit?: number;
}) {
  const limit = Math.max(1, Math.min(100, input.limit ?? 25));
  const jobs = await prisma.automationJob.findMany({
    where: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      type: "PROCESS_INBOUND_MESSAGE",
      status: "PENDING",
      ...(input.keepJobId ? { NOT: { id: input.keepJobId } } : {}),
    },
    orderBy: [{ createdAt: "desc" }],
    take: limit,
  });

  return markInboundJobsSuperseded({
    jobs,
    supersededByJobId: input.keepJobId || null,
    supersededByTraceId: input.keepTraceId || null,
    reason: input.reason || "newer_inbound_message_queued",
    source: input.source || "whatsapp_queue_compaction",
  });
}

export async function compactPendingInboundMessageJobs(input?: {
  limit?: number;
  source?: string;
}) {
  const limit = Math.max(1, Math.min(500, input?.limit ?? 500));
  const pendingJobs = await prisma.automationJob.findMany({
    where: {
      type: "PROCESS_INBOUND_MESSAGE",
      status: "PENDING",
      leadId: { not: null },
    },
    orderBy: [
      { workspaceId: "asc" },
      { leadId: "asc" },
      { createdAt: "desc" },
    ],
    take: limit,
  });

  const newestByLead = new Set<string>();
  const supersededJobs: AutomationJob[] = [];

  for (const job of pendingJobs) {
    const key = buildLeadJobKey(job);
    if (!newestByLead.has(key)) {
      newestByLead.add(key);
      continue;
    }

    supersededJobs.push(job);
  }

  return markInboundJobsSuperseded({
    jobs: supersededJobs,
    reason: "older_pending_inbound_compacted",
    source: input?.source || "automation_queue_compaction",
  });
}

export async function isInboundMessageJobSuperseded(job: AutomationJob) {
  if (job.type !== "PROCESS_INBOUND_MESSAGE" || !job.leadId) {
    return false;
  }

  const newerJob = await prisma.automationJob.findFirst({
    where: {
      workspaceId: job.workspaceId,
      leadId: job.leadId,
      type: "PROCESS_INBOUND_MESSAGE",
      createdAt: { gt: job.createdAt },
      NOT: { id: job.id },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
    },
  });

  return Boolean(newerJob);
}

export async function markInboundMessageJobSuperseded(input: {
  job: AutomationJob;
  reason: string;
  source: string;
}) {
  return markInboundJobsSuperseded({
    jobs: [input.job],
    reason: input.reason,
    source: input.source,
  });
}

export async function enqueueAutomationJob(input: {
  workspaceId: string;
  leadId?: string | null;
  type: AutomationJobType;
  payload: Prisma.InputJsonValue;
  runAt?: Date;
  priority?: number;
  maxAttempts?: number;
  dedupeKey?: string | null;
}) {
  const timer = logger.startTimer("enqueueAutomationJob", {
    workspaceId: input.workspaceId,
    leadId: input.leadId || null,
    type: input.type,
    priority: input.priority ?? 100,
    hasDedupeKey: Boolean(input.dedupeKey),
    runAt: input.runAt || new Date(),
  });

  try {
    const job = await prisma.automationJob.create({
      data: {
        workspaceId: input.workspaceId,
        leadId: input.leadId || null,
        type: input.type,
        payload: input.payload,
        runAt: input.runAt || new Date(),
        priority: input.priority ?? 100,
        maxAttempts: input.maxAttempts ?? 6,
        dedupeKey: input.dedupeKey || null,
      },
    });

    timer.success({
      jobId: job.id,
      runAt: job.runAt,
      maxAttempts: job.maxAttempts,
    });

    return job;
  } catch (error) {
    if (
      input.dedupeKey &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existing = await prisma.automationJob.findUnique({
        where: { dedupeKey: input.dedupeKey },
      });
      logger.info("enqueueAutomationJob.duplicate", {
        workspaceId: input.workspaceId,
        leadId: input.leadId || null,
        type: input.type,
        dedupeKey: input.dedupeKey,
        existingJobId: existing?.id || null,
      });
      timer.success({
        deduped: true,
        jobId: existing?.id || null,
      });
      return existing;
    }
    timer.fail(error);
    throw error;
  }
}

export async function leaseDueAutomationJobs(
  limit = 10,
  leaseMs = DEFAULT_LEASE_MS,
  candidateScanLimit = getAutomationCandidateScanLimit(limit)
) {
  const timer = logger.startTimer("leaseDueAutomationJobs", {
    limit,
    leaseMs,
    candidateScanLimit,
  });

  try {
    // Atomic batch lease using a single SQL CTE.
    // This replaces the old N+1 loop (findMany → count per candidate → update per candidate)
    // with a single round-trip that:
    //   1. Scans candidates (PENDING or expired LEASED)
    //   2. Filters out leads that already have an active lease (LATERAL subquery)
    //   3. Picks at most one job per lead (ROW_NUMBER OVER PARTITION BY)
    //   4. Atomically leases the batch (UPDATE ... RETURNING)
    const leaseExpiresAt = new Date(Date.now() + leaseMs);
    const now = new Date();

    const leased = await prisma.$queryRaw<AutomationJob[]>`
      WITH candidates AS (
        SELECT aj.*
        FROM "AutomationJob" aj
        WHERE aj."runAt" <= ${now}
          AND (
            aj.status = 'PENDING'
            OR (aj.status = 'LEASED' AND aj."leaseExpiresAt" <= ${now})
          )
        ORDER BY aj.priority ASC, aj."runAt" ASC, aj."createdAt" ASC
        LIMIT ${candidateScanLimit}
      ),
      eligible AS (
        SELECT c.*
        FROM candidates c
        WHERE NOT EXISTS (
          SELECT 1 FROM "AutomationJob" active
          WHERE active."workspaceId" = c."workspaceId"
            AND active."leadId" = c."leadId"
            AND active.status = 'LEASED'
            AND active."leaseExpiresAt" > ${now}
            AND active.id != c.id
            AND c."leadId" IS NOT NULL
        )
      ),
      ranked AS (
        SELECT e.*,
          ROW_NUMBER() OVER (
            PARTITION BY COALESCE(e."leadId", e.id)
            ORDER BY e.priority ASC, e."runAt" ASC, e."createdAt" ASC
          ) AS rn
        FROM eligible e
      ),
      to_lease AS (
        SELECT id FROM ranked WHERE rn = 1 LIMIT ${limit}
      )
      UPDATE "AutomationJob" aj
      SET status = 'LEASED', "leaseExpiresAt" = ${leaseExpiresAt}
      FROM to_lease tl
      WHERE aj.id = tl.id
        AND (
          aj.status = 'PENDING'
          OR (aj.status = 'LEASED' AND aj."leaseExpiresAt" <= ${now})
        )
      RETURNING aj.*
    `;

    timer.success({
      leasedCount: leased.length,
      leasedJobIds: leased.map((job) => job.id),
    });
    return leased;
  } catch (error) {
    // Fallback to serial lease on SQL error (e.g. schema mismatch)
    logger.warn("leaseDueAutomationJobs.batchLeaseFailed", { error });
    return leaseDueAutomationJobsSerial(limit, leaseMs, candidateScanLimit, timer);
  }
}

/** Serial fallback lease — used if the batch CTE fails. */
async function leaseDueAutomationJobsSerial(
  limit: number,
  leaseMs: number,
  candidateScanLimit: number,
  timer: ReturnType<ReturnType<typeof createLogger>["startTimer"]>
) {
  const now = new Date();
  const candidates = await prisma.automationJob.findMany({
    where: {
      runAt: { lte: now },
      OR: [
        { status: "PENDING" },
        { status: "LEASED", leaseExpiresAt: { lte: now } },
      ],
    },
    orderBy: [{ priority: "asc" }, { runAt: "asc" }, { createdAt: "asc" }],
    take: candidateScanLimit,
  });

  const leased: AutomationJob[] = [];
  for (const candidate of candidates) {
    if (await hasActiveLeaseForSameLead(candidate, now)) continue;

    const leaseExpiresAt = new Date(Date.now() + leaseMs);
    const result = await prisma.automationJob.updateMany({
      where: {
        id: candidate.id,
        OR: [
          { status: "PENDING" },
          { status: "LEASED", leaseExpiresAt: { lte: now } },
        ],
      },
      data: { status: "LEASED", leaseExpiresAt },
    });

    if (result.count === 1) {
      leased.push({ ...candidate, status: "LEASED", leaseExpiresAt });
    }
    if (leased.length >= limit) break;
  }

  timer.success({
    candidateCount: candidates.length,
    leasedCount: leased.length,
    leasedJobIds: leased.map((job) => job.id),
    serialFallback: true,
  });
  return leased;
}

export async function leaseAutomationJobsByIds(
  jobIds: string[],
  leaseMs = DEFAULT_LEASE_MS
) {
  const uniqueJobIds = Array.from(
    new Set(jobIds.map((jobId) => jobId.trim()).filter(Boolean))
  );
  const timer = logger.startTimer("leaseAutomationJobsByIds", {
    requestedJobCount: jobIds.length,
    uniqueJobCount: uniqueJobIds.length,
    leaseMs,
  });

  if (uniqueJobIds.length === 0) {
    timer.success({ candidateCount: 0, leasedCount: 0 });
    return [];
  }

  const now = new Date();
  const candidates = await prisma.automationJob.findMany({
    where: {
      id: { in: uniqueJobIds },
      OR: [
        { status: "PENDING" },
        {
          status: "LEASED",
          leaseExpiresAt: { lte: now },
        },
      ],
    },
  });
  const order = new Map(uniqueJobIds.map((jobId, index) => [jobId, index]));
  candidates.sort(
    (left, right) =>
      (order.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
      (order.get(right.id) ?? Number.MAX_SAFE_INTEGER)
  );

  const leased: AutomationJob[] = [];
  logger.debug("leaseAutomationJobsByIds.candidates", {
    requestedJobIds: uniqueJobIds,
    candidateCount: candidates.length,
    candidateIds: candidates.map((candidate) => candidate.id),
  });

  for (const candidate of candidates) {
    if (await hasActiveLeaseForSameLead(candidate, now)) {
      logger.debug("leaseAutomationJobsByIds.skippedLeadActiveLease", {
        jobId: candidate.id,
        workspaceId: candidate.workspaceId,
        leadId: candidate.leadId,
      });
      continue;
    }

    const leaseExpiresAt = new Date(Date.now() + leaseMs);
    const result = await prisma.automationJob.updateMany({
      where: {
        id: candidate.id,
        OR: [
          { status: "PENDING" },
          { status: "LEASED", leaseExpiresAt: { lte: now } },
        ],
      },
      data: {
        status: "LEASED",
        leaseExpiresAt,
      },
    });

    if (result.count === 1) {
      leased.push({ ...candidate, status: "LEASED", leaseExpiresAt });
    }
  }

  timer.success({
    candidateCount: candidates.length,
    leasedCount: leased.length,
    leasedJobIds: leased.map((job) => job.id),
  });
  return leased;
}

export async function recoverExpiredAutomationLeases(input?: {
  limit?: number;
  now?: Date;
}) {
  const limit = Math.max(1, Math.min(250, input?.limit ?? 100));
  const now = input?.now || new Date();
  const timer = logger.startTimer("recoverExpiredAutomationLeases", {
    limit,
    now,
  });

  const expiredJobs = await prisma.automationJob.findMany({
    where: {
      status: "LEASED",
      leaseExpiresAt: { lte: now },
    },
    select: {
      id: true,
    },
    orderBy: [{ leaseExpiresAt: "asc" }, { createdAt: "asc" }],
    take: limit,
  });
  const expiredJobIds = expiredJobs.map((job) => job.id);

  if (expiredJobIds.length === 0) {
    timer.success({ recoveredCount: 0 });
    return { recoveredCount: 0, recoveredJobIds: [] as string[] };
  }

  const result = await prisma.automationJob.updateMany({
    where: {
      id: { in: expiredJobIds },
      status: "LEASED",
      leaseExpiresAt: { lte: now },
    },
    data: {
      status: "PENDING",
      leaseExpiresAt: null,
    },
  });

  await prisma.agentTurnTrace.updateMany({
    where: {
      automationJobId: { in: expiredJobIds },
      status: "RUNNING",
    },
    data: {
      status: "QUEUED",
      startedAt: null,
      errorStage: null,
      errorMessage: null,
    },
  });

  timer.success({
    recoveredCount: result.count,
    recoveredJobIds: expiredJobIds,
  });
  return { recoveredCount: result.count, recoveredJobIds: expiredJobIds };
}

export async function leaseNextDueAutomationJobForLead(input: {
  workspaceId: string;
  leadId: string;
  leaseMs?: number;
}) {
  const now = new Date();
  const candidate = await prisma.automationJob.findFirst({
    where: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      runAt: { lte: now },
      OR: [
        { status: "PENDING" },
        {
          status: "LEASED",
          leaseExpiresAt: { lte: now },
        },
      ],
    },
    orderBy: [{ priority: "asc" }, { runAt: "asc" }, { createdAt: "asc" }],
  });

  if (!candidate || (await hasActiveLeaseForSameLead(candidate, now))) {
    return null;
  }

  const leaseExpiresAt = new Date(
    Date.now() + (input.leaseMs ?? DEFAULT_LEASE_MS)
  );
  const result = await prisma.automationJob.updateMany({
    where: {
      id: candidate.id,
      OR: [
        { status: "PENDING" },
        {
          status: "LEASED",
          leaseExpiresAt: { lte: now },
        },
      ],
    },
    data: {
      status: "LEASED",
      leaseExpiresAt,
    },
  });

  if (result.count !== 1) {
    return null;
  }

  logger.debug("leaseNextDueAutomationJobForLead.leased", {
    jobId: candidate.id,
    workspaceId: input.workspaceId,
    leadId: input.leadId,
  });

  return { ...candidate, status: "LEASED" as const, leaseExpiresAt };
}

export async function completeAutomationJob(jobId: string) {
  const timer = logger.startTimer("completeAutomationJob", { jobId });
  await prisma.automationJob.update({
    where: { id: jobId },
    data: {
      status: "SUCCEEDED",
      leaseExpiresAt: null,
      lastError: null,
    },
  });
  timer.success();
}

export async function recordAutomationJobWorkerRun(input: {
  jobId: string;
  source: string;
  status: "SUCCEEDED" | "FAILED";
  errorMessage?: string | null;
}) {
  try {
    const job = await prisma.automationJob.findUnique({
      where: { id: input.jobId },
      select: { payload: true },
    });
    if (!job) {
      return;
    }

    const payload = asPayloadRecord(job.payload);
    await prisma.automationJob.update({
      where: { id: input.jobId },
      data: {
        payload: {
          ...payload,
          worker: {
            ...asPayloadRecord(payload.worker),
            source: input.source,
            status: input.status,
            errorMessage: input.errorMessage || null,
            processedAt: new Date().toISOString(),
          },
        } satisfies Prisma.InputJsonValue,
      },
    });
  } catch (error) {
    logger.warn("recordAutomationJobWorkerRun.failed", {
      jobId: input.jobId,
      source: input.source,
      status: input.status,
      error,
    });
  }
}

export async function failAutomationJob(job: AutomationJob, error: unknown) {
  const timer = logger.startTimer("failAutomationJob", {
    jobId: job.id,
    workspaceId: job.workspaceId,
    leadId: job.leadId,
    type: job.type,
    currentAttempts: job.attempts,
    maxAttempts: job.maxAttempts,
  });
  const attempts = job.attempts + 1;
  const message = error instanceof Error ? error.message : "Unknown automation error";
  const hasAttemptsLeft = attempts < job.maxAttempts;
  const retryDelayMinutes = Math.min(30, Math.max(1, attempts * 2));
  const providerEventId = readProviderEventIdFromJob(job);
  const traceId = readTraceIdFromJob(job);

  await prisma.automationJob.update({
    where: { id: job.id },
    data: {
      attempts,
      lastError: message,
      leaseExpiresAt: null,
      status: hasAttemptsLeft ? "PENDING" : "DEAD_LETTER",
      runAt: hasAttemptsLeft
        ? new Date(Date.now() + retryDelayMinutes * 60 * 1000)
        : job.runAt,
    },
  });

  if (traceId) {
    await recordAgentTurnTraceFailed({
      traceId,
      errorStage: hasAttemptsLeft
        ? "automation_retry_scheduled"
        : "automation_dead_letter",
      error,
      diagnostics: {
        jobId: job.id,
        jobType: job.type,
        attempts,
        maxAttempts: job.maxAttempts,
        nextJobStatus: hasAttemptsLeft ? "PENDING" : "DEAD_LETTER",
        retryDelayMinutes: hasAttemptsLeft ? retryDelayMinutes : null,
      },
    }).catch((traceError) => {
      logger.warn("failAutomationJob.traceRecordFailed", {
        jobId: job.id,
        traceId,
        traceError,
      });
    });
  }

  if (!hasAttemptsLeft && providerEventId) {
    await markProviderEventFailed(providerEventId, error);
  }

  if (!hasAttemptsLeft && job.leadId) {
    const deadLetterSummary = buildDeadLetterSummary(job.type, message);
    const deadLetterSource = buildDeadLetterSource(job.type);
    await recordLeadTimelineEvent({
      workspaceId: job.workspaceId,
      leadId: job.leadId,
      type: "NOTE_ADDED",
      source: deadLetterSource,
      summary: deadLetterSummary,
      details: {
        jobId: job.id,
        jobType: job.type,
        attempts,
        maxAttempts: job.maxAttempts,
        lastError: message,
        providerEventId,
      },
    }).catch((timelineError) => {
      logger.warn("failAutomationJob.timelineRecordFailed", {
        jobId: job.id,
        timelineError,
      });
    });
  }

  timer.success({
    nextStatus: hasAttemptsLeft ? "PENDING" : "DEAD_LETTER",
    attempts,
    retryDelayMinutes: hasAttemptsLeft ? retryDelayMinutes : null,
    errorMessage: message,
  });
}

function asPayloadRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export async function touchLeadAutomationState(input: {
  workspaceId: string;
  leadId: string;
  status?: string;
  patch?: Record<string, unknown>;
}) {
  const data: Record<string, unknown> = {
    ...(input.status ? { status: input.status } : {}),
    ...(input.patch || {}),
  };

  logger.debug("touchLeadAutomationState", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    status: input.status || null,
    patchKeys: Object.keys(input.patch || {}),
  });

  await prisma.leadAutomationState.upsert({
    where: { leadId: input.leadId },
    create: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      ...(data as object),
    },
    update: data,
  });
}

export async function recordProviderEvent(input: {
  workspaceId?: string | null;
  provider: "WHATSAPP" | "VAPI" | "BOLNA";
  externalEventId: string;
  eventType: string;
  payload: Prisma.InputJsonValue;
}) {
  const timer = logger.startTimer("recordProviderEvent", {
    workspaceId: input.workspaceId || null,
    provider: input.provider,
    eventType: input.eventType,
    externalEventId: input.externalEventId,
  });
  try {
    const event = await prisma.providerEvent.create({
      data: {
        workspaceId: input.workspaceId || null,
        provider: input.provider,
        externalEventId: input.externalEventId,
        eventType: input.eventType,
        payload: input.payload,
      },
    });

    timer.success({
      eventId: event.id,
      duplicate: false,
    });
    return { event, duplicate: false as const };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const event = await prisma.providerEvent.findFirst({
        where: {
          provider: input.provider,
          externalEventId: input.externalEventId,
        },
      });

      timer.success({
        eventId: event?.id || null,
        duplicate: true,
      });
      return { event, duplicate: true as const };
    }
    timer.fail(error);
    throw error;
  }
}

export async function markProviderEventProcessed(eventId: string) {
  logger.debug("markProviderEventProcessed", { eventId });
  await prisma.providerEvent.update({
    where: { id: eventId },
    data: {
      processStatus: "PROCESSED",
      processedAt: new Date(),
      error: null,
    },
  });
}

export async function markProviderEventFailed(eventId: string, error: unknown) {
  logger.warn("markProviderEventFailed", {
    eventId,
    error,
  });
  await prisma.providerEvent.update({
    where: { id: eventId },
    data: {
      processStatus: "FAILED",
      error: error instanceof Error ? error.message : "Unknown provider event error",
    },
  });
}

function buildDeadLetterSummary(jobType: string, errorMessage: string): string {
  const truncatedError = errorMessage.length > 200
    ? `${errorMessage.slice(0, 197)}...`
    : errorMessage;

  switch (jobType) {
    case "PROCESS_INBOUND_MESSAGE":
      return `Queued WhatsApp AI processing failed after all retry attempts and needs operator attention. Error: ${truncatedError}`;
    case "PROCESS_WHATSAPP_POST_REPLY":
      return `WhatsApp post-reply lead maintenance failed after all retry attempts. The reply was already sent; lead state, routing, or memory may need review. Error: ${truncatedError}`;
    case "START_VAPI_CALL":
    case "START_AI_CALL":
      return `Scheduled AI voice call failed after all retry attempts. The call was not completed. Error: ${truncatedError}`;
    case "PROCESS_VAPI_RESULT":
    case "PROCESS_AI_CALL_RESULT":
      return `Processing of AI call result failed after all retry attempts. Call data may be incomplete. Error: ${truncatedError}`;
    case "ATTEMPT_BOOKING":
      return `Automated booking attempt failed after all retries. Manual booking may be needed. Error: ${truncatedError}`;
    case "ADVANCE_SEQUENCE":
      return `Follow-up sequence step failed after all retry attempts. Sequence may be stalled. Error: ${truncatedError}`;
    case "CRM_SYNC":
      return `CRM sync failed after all retry attempts. Lead data may be out of sync. Error: ${truncatedError}`;
    case "SEND_WHATSAPP_MESSAGE":
      return `Scheduled WhatsApp message delivery failed after all retry attempts. Error: ${truncatedError}`;
    default:
      return `Automation job (${jobType}) failed after all retry attempts and needs operator attention. Error: ${truncatedError}`;
  }
}

function buildDeadLetterSource(jobType: string): string {
  switch (jobType) {
    case "PROCESS_INBOUND_MESSAGE":
    case "PROCESS_WHATSAPP_POST_REPLY":
      return "WHATSAPP_AI_QUEUE";
    case "START_VAPI_CALL":
    case "START_AI_CALL":
    case "PROCESS_VAPI_RESULT":
    case "PROCESS_AI_CALL_RESULT":
      return "AI_CALL_QUEUE";
    case "ATTEMPT_BOOKING":
      return "BOOKING_QUEUE";
    case "ADVANCE_SEQUENCE":
      return "SEQUENCE_QUEUE";
    case "CRM_SYNC":
      return "CRM_QUEUE";
    case "SEND_WHATSAPP_MESSAGE":
      return "WHATSAPP_DELIVERY_QUEUE";
    default:
      return "AUTOMATION_QUEUE";
  }
}
