import { Prisma, type AutomationJob, type AutomationJobType } from "@prisma/client";

import { recordAgentTurnTraceFailed } from "@/lib/ai/turn-trace";
import { recordLeadTimelineEvent } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { getAutomationCandidateScanLimit } from "@/lib/automation/worker-policy";

const DEFAULT_LEASE_MS = 4 * 60 * 1000;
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
  const now = new Date();

  const candidates = await prisma.automationJob.findMany({
    where: {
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
    take: candidateScanLimit,
  });

  const leased: AutomationJob[] = [];
  logger.debug("leaseDueAutomationJobs.candidates", {
    limit,
    candidateCount: candidates.length,
    candidateIds: candidates.map((candidate) => candidate.id),
  });

  for (const candidate of candidates) {
    if (await hasActiveLeaseForSameLead(candidate, now)) {
      logger.debug("leaseDueAutomationJobs.skippedLeadActiveLease", {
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

    if (leased.length >= limit) {
      break;
    }
  }

  timer.success({
    candidateCount: candidates.length,
    leasedCount: leased.length,
    leasedJobIds: leased.map((job) => job.id),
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
  provider: "WHATSAPP" | "VAPI";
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
    case "START_VAPI_CALL":
      return `Scheduled AI voice call failed after all retry attempts. The call was not completed. Error: ${truncatedError}`;
    case "PROCESS_VAPI_RESULT":
      return `Processing of Vapi call result failed after all retry attempts. Call data may be incomplete. Error: ${truncatedError}`;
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
      return "WHATSAPP_AI_QUEUE";
    case "START_VAPI_CALL":
    case "PROCESS_VAPI_RESULT":
      return "VAPI_QUEUE";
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

export async function getDeadLetterSummary(workspaceId: string) {
  const [deadLetterCounts, recentDeadLetters, pendingStats] = await Promise.all([
    prisma.automationJob.groupBy({
      by: ["type"],
      where: {
        workspaceId,
        status: "DEAD_LETTER",
      },
      _count: { id: true },
    }),
    prisma.automationJob.findMany({
      where: {
        workspaceId,
        status: "DEAD_LETTER",
      },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: {
        id: true,
        type: true,
        leadId: true,
        lastError: true,
        attempts: true,
        maxAttempts: true,
        updatedAt: true,
        createdAt: true,
      },
    }),
    prisma.automationJob.aggregate({
      where: {
        workspaceId,
        status: "PENDING",
      },
      _count: { id: true },
      _min: { runAt: true },
    }),
  ]);

  const totalDeadLetters = deadLetterCounts.reduce(
    (sum, group) => sum + group._count.id,
    0
  );

  const oldestPendingAge = pendingStats._min.runAt
    ? Math.max(
        0,
        Math.floor(
          (Date.now() - pendingStats._min.runAt.getTime()) / (1000 * 60)
        )
      )
    : null;

  return {
    totalDeadLetters,
    deadLettersByType: Object.fromEntries(
      deadLetterCounts.map((group) => [group.type, group._count.id])
    ),
    recentDeadLetters,
    pendingJobCount: pendingStats._count.id,
    oldestPendingAgeMinutes: oldestPendingAge,
  };
}
