import {
  Prisma,
  type AutomationJob,
  type AutomationJobStatus,
  type AutomationJobType,
  type ProviderEvent,
  type ProviderEventSource,
} from "@prisma/client";

import { dispatchAutomationJobImmediately } from "@/lib/automation/dispatch";
import {
  enqueueAutomationJob,
  markProviderEventFailed,
} from "@/lib/automation/jobs";
import { recordLeadTimelineEvent } from "@/lib/automation/memory";
import { getAutomationWorkerRuntimeStatus } from "@/lib/automation/runtime-status";
import { getWhatsAppReplySlaMs } from "@/lib/automation/worker-policy";
import { recordAgentTurnTraceDiagnostics } from "@/lib/ai/turn-trace";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { redactSensitiveText } from "@/lib/redaction";

const logger = createLogger({ component: "automationRecovery" });

const RECOVERABLE_JOB_STATUSES: AutomationJobStatus[] = [
  "DEAD_LETTER",
  "FAILED",
];
const CANCELABLE_JOB_STATUSES: AutomationJobStatus[] = [
  "PENDING",
  "LEASED",
  "FAILED",
  "DEAD_LETTER",
];
const DEAD_LETTER_LIMIT = 20;
const PROVIDER_EVENT_LIMIT = 20;

type LeadSnapshot = {
  id: string;
  name: string | null;
  whatsappName: string | null;
  whatsappPhone: string | null;
  status: string;
  score: number;
};

type LinkedJobSnapshot = {
  id: string;
  type: AutomationJobType;
  status: AutomationJobStatus;
  leadId: string | null;
  lastError: string | null;
  updatedAt: string;
};

type AutomationJobForRecovery = AutomationJob & {
  lead: LeadSnapshot | null;
};

export type ReliabilityControlRoomView = Awaited<
  ReturnType<typeof getReliabilityControlRoom>
>;

export class AutomationRecoveryError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "AutomationRecoveryError";
    this.status = status;
    this.code = code;
  }
}

export async function getReliabilityControlRoom(workspaceId: string) {
  const now = new Date();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const replySlaMs = getWhatsAppReplySlaMs();

  const [
    queueGroups,
    oldestPendingGroups,
    deadLetterJobs,
    providerEvents,
    recentCompletedTraces,
    worker,
  ] = await Promise.all([
    prisma.automationJob.groupBy({
      by: ["type", "status"],
      where: { workspaceId },
      _count: { id: true },
    }),
    prisma.automationJob.groupBy({
      by: ["type"],
      where: {
        workspaceId,
        status: "PENDING",
      },
      _count: { id: true },
      _min: { runAt: true },
    }),
    prisma.automationJob.findMany({
      where: { workspaceId, status: "DEAD_LETTER" },
      orderBy: [{ updatedAt: "desc" }],
      take: DEAD_LETTER_LIMIT,
      include: {
        lead: {
          select: {
            id: true,
            name: true,
            whatsappName: true,
            whatsappPhone: true,
            status: true,
            score: true,
          },
        },
      },
    }),
    prisma.providerEvent.findMany({
      where: {
        workspaceId,
        processStatus: { in: ["PENDING", "FAILED"] },
      },
      orderBy: [{ receivedAt: "desc" }],
      take: PROVIDER_EVENT_LIMIT,
    }),
    prisma.agentTurnTrace.findMany({
      where: {
        workspaceId,
        status: "SUCCEEDED",
        startedAt: { not: null },
        completedAt: { gte: dayAgo },
      },
      select: { startedAt: true, completedAt: true },
      orderBy: { completedAt: "desc" },
      take: 200,
    }),
    getAutomationWorkerRuntimeStatus(workspaceId),
  ]);

  const linkedProviderJobs = await loadProviderEventLinkedJobs(
    workspaceId,
    providerEvents.map((event) => event.id)
  );
  const traceLinks = await loadTraceLinks(
    workspaceId,
    deadLetterJobs,
    Array.from(linkedProviderJobs.values()).filter(
      (job): job is LinkedJobSnapshot => Boolean(job)
    )
  );
  const providerLeadMap = await loadProviderEventLeadMap(
    workspaceId,
    providerEvents,
    linkedProviderJobs
  );
  const queueByType = buildQueueStateByType(
    queueGroups,
    oldestPendingGroups,
    now
  );
  const latency = buildReplyLatency(recentCompletedTraces, replySlaMs);
  const deadLetters = deadLetterJobs.map((job) =>
    mapDeadLetterJob(job, traceLinks)
  );
  const providerEventItems = providerEvents.map((event) =>
    mapProviderEvent(event, linkedProviderJobs.get(event.id) || null, providerLeadMap)
  );

  return {
    generatedAt: now.toISOString(),
    worker,
    queue: {
      totals: buildQueueTotals(queueGroups),
      byType: queueByType,
      oldestDuePending: queueByType
        .filter((item) => item.oldestPendingAgeMinutes !== null)
        .sort(
          (left, right) =>
            (right.oldestPendingAgeMinutes || 0) -
            (left.oldestPendingAgeMinutes || 0)
        )[0] || null,
    },
    latency,
    deadLetters,
    providerEvents: providerEventItems,
  };
}

export async function retryAutomationJob(input: {
  workspaceId: string;
  jobId: string;
  userId: string;
  source?: string;
}) {
  const job = await loadAutomationJobForRecovery(input.workspaceId, input.jobId);
  if (!job) {
    throw new AutomationRecoveryError(404, "job_not_found", "Automation job not found.");
  }
  if (!RECOVERABLE_JOB_STATUSES.includes(job.status)) {
    throw new AutomationRecoveryError(
      409,
      "job_not_retryable",
      `Only failed or dead-letter jobs can be retried. Current status is ${job.status}.`
    );
  }

  const now = new Date();
  const payload = buildRecoveryPayload(job.payload, {
    action: "retry",
    userId: input.userId,
    source: input.source || "dashboard_control_room",
    at: now,
    previousStatus: job.status,
    previousAttempts: job.attempts,
    previousError: job.lastError,
  });

  const updatedCount = await prisma.automationJob.updateMany({
    where: {
      id: job.id,
      workspaceId: input.workspaceId,
      status: { in: RECOVERABLE_JOB_STATUSES },
    },
    data: {
      status: "PENDING",
      attempts: 0,
      runAt: now,
      leaseExpiresAt: null,
      lastError: null,
      payload,
    },
  });

  if (updatedCount.count !== 1) {
    throw new AutomationRecoveryError(
      409,
      "job_changed",
      "Automation job changed before retry could be applied. Refresh and try again."
    );
  }

  await resetLinkedProviderAndTrace(job, "retry", now);
  await recordRecoveryTimeline(job, {
    action: "retried",
    userId: input.userId,
    source: "AUTOMATION_RECOVERY",
    details: {
      previousStatus: job.status,
      previousAttempts: job.attempts,
      previousError: redactError(job.lastError),
    },
  });

  const updatedJob = await prisma.automationJob.findUnique({
    where: { id: job.id },
  });
  if (!updatedJob) {
    throw new AutomationRecoveryError(404, "job_not_found", "Automation job not found after retry.");
  }

  const dispatch = await dispatchAutomationJobImmediately({
    job: updatedJob,
    source: input.source || "dashboard_job_retry",
    traceId: readTraceIdFromPayload(updatedJob.payload),
    providerEventId: readProviderEventIdFromPayload(updatedJob.payload),
  });

  return {
    status: "retried" as const,
    job: mapJobActionSnapshot(updatedJob),
    dispatch,
  };
}

export async function cancelAutomationJob(input: {
  workspaceId: string;
  jobId: string;
  userId: string;
  reason?: string | null;
}) {
  const job = await loadAutomationJobForRecovery(input.workspaceId, input.jobId);
  if (!job) {
    throw new AutomationRecoveryError(404, "job_not_found", "Automation job not found.");
  }
  if (!CANCELABLE_JOB_STATUSES.includes(job.status)) {
    throw new AutomationRecoveryError(
      409,
      "job_not_cancelable",
      `Only pending, expired leased, failed, or dead-letter jobs can be cancelled. Current status is ${job.status}.`
    );
  }
  if (job.status === "LEASED" && job.leaseExpiresAt && job.leaseExpiresAt.getTime() > Date.now()) {
    throw new AutomationRecoveryError(
      409,
      "job_active_lease",
      "This job is actively leased by a worker. Wait for the lease to expire or let the worker finish."
    );
  }

  const now = new Date();
  const reason = normalizeRecoveryReason(input.reason) || "Cancelled by workspace admin.";
  const payload = buildRecoveryPayload(job.payload, {
    action: "cancel",
    userId: input.userId,
    source: "dashboard_control_room",
    at: now,
    previousStatus: job.status,
    previousAttempts: job.attempts,
    previousError: job.lastError,
    reason,
  });

  const updatedCount = await prisma.automationJob.updateMany({
    where: {
      id: job.id,
      workspaceId: input.workspaceId,
      status: { in: CANCELABLE_JOB_STATUSES },
      OR: [
        { status: { not: "LEASED" } },
        { leaseExpiresAt: null },
        { leaseExpiresAt: { lte: now } },
      ],
    },
    data: {
      status: "CANCELLED",
      leaseExpiresAt: null,
      lastError: reason,
      payload,
    },
  });

  if (updatedCount.count !== 1) {
    throw new AutomationRecoveryError(
      409,
      "job_changed",
      "Automation job changed before cancellation could be applied. Refresh and try again."
    );
  }

  const providerEventId = readProviderEventIdFromPayload(job.payload);
  if (providerEventId) {
    await markProviderEventFailed(
      providerEventId,
      new Error(`Linked automation job was cancelled by an operator: ${reason}`)
    ).catch((error) => {
      logger.warn("cancelAutomationJob.providerEventMarkFailed", {
        jobId: job.id,
        providerEventId,
        error,
      });
    });
  }

  const traceId = readTraceIdFromPayload(job.payload);
  if (traceId) {
    await prisma.agentTurnTrace
      .updateMany({
        where: { id: traceId, workspaceId: input.workspaceId },
        data: {
          status: "FAILED",
          completedAt: now,
          errorStage: "automation_job_cancelled",
          errorMessage: reason,
        },
      })
      .catch((error) => {
        logger.warn("cancelAutomationJob.traceUpdateFailed", {
          jobId: job.id,
          traceId,
          error,
        });
      });
  }

  await recordRecoveryTimeline(job, {
    action: "cancelled",
    userId: input.userId,
    source: "AUTOMATION_RECOVERY",
    details: {
      previousStatus: job.status,
      previousAttempts: job.attempts,
      reason,
    },
  });

  const updatedJob = await prisma.automationJob.findUnique({
    where: { id: job.id },
  });

  return {
    status: "cancelled" as const,
    job: updatedJob ? mapJobActionSnapshot(updatedJob) : null,
  };
}

export async function replayProviderEvent(input: {
  workspaceId: string;
  providerEventId: string;
  userId: string;
}) {
  const event = await prisma.providerEvent.findFirst({
    where: {
      id: input.providerEventId,
      workspaceId: input.workspaceId,
    },
  });
  if (!event) {
    throw new AutomationRecoveryError(
      404,
      "provider_event_not_found",
      "Provider event not found."
    );
  }
  if (event.processStatus === "PROCESSED") {
    throw new AutomationRecoveryError(
      409,
      "provider_event_already_processed",
      "Processed provider events are not replayed from the dashboard."
    );
  }

  const linkedJob = await findAutomationJobForProviderEvent(
    input.workspaceId,
    event.id
  );
  if (linkedJob) {
    if (linkedJob.status === "SUCCEEDED") {
      throw new AutomationRecoveryError(
        409,
        "linked_job_succeeded",
        "The linked automation job already succeeded."
      );
    }
    if (linkedJob.status === "PENDING") {
      const dispatch = await dispatchAutomationJobImmediately({
        job: linkedJob,
        source: "dashboard_provider_event_replay",
        providerEventId: event.id,
        traceId: readTraceIdFromPayload(linkedJob.payload),
      });
      await recordProviderReplayTimeline(event, linkedJob, input.userId, "redispatched");
      return {
        status: "redispatched" as const,
        providerEventId: event.id,
        job: mapJobActionSnapshot(linkedJob),
        dispatch,
      };
    }
    if (linkedJob.status === "LEASED" && linkedJob.leaseExpiresAt && linkedJob.leaseExpiresAt.getTime() > Date.now()) {
      throw new AutomationRecoveryError(
        409,
        "linked_job_active",
        "The linked job is actively leased by a worker."
      );
    }

    return retryAutomationJob({
      workspaceId: input.workspaceId,
      jobId: linkedJob.id,
      userId: input.userId,
      source: "dashboard_provider_event_replay",
    });
  }

  const replayJob = await createProviderEventReplayJob(event);
  await prisma.providerEvent.update({
    where: { id: event.id },
    data: {
      processStatus: "PENDING",
      error: null,
      processedAt: null,
    },
  });

  await recordProviderReplayTimeline(event, replayJob, input.userId, "queued");

  const dispatch = await dispatchAutomationJobImmediately({
    job: replayJob,
    source: "dashboard_provider_event_replay",
    providerEventId: event.id,
  });

  return {
    status: "queued" as const,
    providerEventId: event.id,
    job: mapJobActionSnapshot(replayJob),
    dispatch,
  };
}

async function loadProviderEventLinkedJobs(
  workspaceId: string,
  providerEventIds: string[]
) {
  const linkedJobs = new Map<string, LinkedJobSnapshot | null>();
  await Promise.all(
    providerEventIds.map(async (providerEventId) => {
      const job = await findAutomationJobForProviderEvent(workspaceId, providerEventId);
      linkedJobs.set(providerEventId, job ? mapLinkedJob(job) : null);
    })
  );
  return linkedJobs;
}

async function findAutomationJobForProviderEvent(
  workspaceId: string,
  providerEventId: string
) {
  return prisma.automationJob.findFirst({
    where: {
      workspaceId,
      payload: {
        path: ["providerEventId"],
        equals: providerEventId,
      },
    },
    orderBy: [{ updatedAt: "desc" }],
  });
}

async function loadTraceLinks(
  workspaceId: string,
  deadLetterJobs: AutomationJobForRecovery[],
  linkedJobs: LinkedJobSnapshot[]
) {
  const jobIds = [
    ...deadLetterJobs.map((job) => job.id),
    ...linkedJobs.map((job) => job.id),
  ];
  const traceIds = [
    ...deadLetterJobs.map((job) => readTraceIdFromPayload(job.payload)),
  ].filter((traceId): traceId is string => Boolean(traceId));

  if (jobIds.length === 0 && traceIds.length === 0) {
    return {
      byJobId: new Map<string, { id: string; status: string; errorMessage: string | null }>(),
      byTraceId: new Map<string, { id: string; status: string; errorMessage: string | null }>(),
    };
  }

  const traces = await prisma.agentTurnTrace.findMany({
    where: {
      workspaceId,
      OR: [
        jobIds.length > 0 ? { automationJobId: { in: jobIds } } : undefined,
        traceIds.length > 0 ? { id: { in: traceIds } } : undefined,
      ].filter(Boolean) as Prisma.AgentTurnTraceWhereInput[],
    },
    select: {
      id: true,
      automationJobId: true,
      status: true,
      errorMessage: true,
    },
    take: 100,
  });

  const byJobId = new Map<string, { id: string; status: string; errorMessage: string | null }>();
  const byTraceId = new Map<string, { id: string; status: string; errorMessage: string | null }>();
  for (const trace of traces) {
    const snapshot = {
      id: trace.id,
      status: trace.status,
      errorMessage: trace.errorMessage,
    };
    byTraceId.set(trace.id, snapshot);
    if (trace.automationJobId) {
      byJobId.set(trace.automationJobId, snapshot);
    }
  }

  return { byJobId, byTraceId };
}

async function loadProviderEventLeadMap(
  workspaceId: string,
  events: ProviderEvent[],
  linkedJobs: Map<string, LinkedJobSnapshot | null>
) {
  const leadIds = new Set<string>();
  for (const event of events) {
    const linkedJob = linkedJobs.get(event.id);
    if (linkedJob?.leadId) {
      leadIds.add(linkedJob.leadId);
      continue;
    }
    const leadId = readLeadIdFromProviderPayload(event.provider, event.payload);
    if (leadId) {
      leadIds.add(leadId);
    }
  }

  if (leadIds.size === 0) {
    return new Map<string, LeadSnapshot>();
  }

  const leads = await prisma.lead.findMany({
    where: {
      workspaceId,
      id: { in: Array.from(leadIds) },
    },
    select: {
      id: true,
      name: true,
      whatsappName: true,
      whatsappPhone: true,
      status: true,
      score: true,
    },
  });
  return new Map(leads.map((lead) => [lead.id, lead]));
}

function buildQueueStateByType(
  queueGroups: Array<{
    type: AutomationJobType;
    status: AutomationJobStatus;
    _count: { id: number };
  }>,
  oldestPendingGroups: Array<{
    type: AutomationJobType;
    _count: { id: number };
    _min: { runAt: Date | null };
  }>,
  now: Date
) {
  const byType = new Map<
    AutomationJobType,
    {
      type: AutomationJobType;
      pending: number;
      leased: number;
      failed: number;
      deadLetter: number;
      cancelled: number;
      succeeded: number;
      oldestPendingAt: string | null;
      oldestPendingAgeMinutes: number | null;
    }
  >();

  function ensure(type: AutomationJobType) {
    const existing = byType.get(type);
    if (existing) return existing;
    const created = {
      type,
      pending: 0,
      leased: 0,
      failed: 0,
      deadLetter: 0,
      cancelled: 0,
      succeeded: 0,
      oldestPendingAt: null,
      oldestPendingAgeMinutes: null,
    };
    byType.set(type, created);
    return created;
  }

  for (const group of queueGroups) {
    const row = ensure(group.type);
    const count = group._count.id;
    if (group.status === "PENDING") row.pending = count;
    if (group.status === "LEASED") row.leased = count;
    if (group.status === "FAILED") row.failed = count;
    if (group.status === "DEAD_LETTER") row.deadLetter = count;
    if (group.status === "CANCELLED") row.cancelled = count;
    if (group.status === "SUCCEEDED") row.succeeded = count;
  }

  for (const group of oldestPendingGroups) {
    const row = ensure(group.type);
    row.pending = group._count.id;
    row.oldestPendingAt = group._min.runAt?.toISOString() || null;
    row.oldestPendingAgeMinutes = group._min.runAt && group._min.runAt <= now
      ? Math.floor((now.getTime() - group._min.runAt.getTime()) / 60000)
      : null;
  }

  return Array.from(byType.values()).sort((left, right) => {
    const risk =
      right.deadLetter - left.deadLetter ||
      right.failed - left.failed ||
      right.pending - left.pending;
    if (risk !== 0) return risk;
    return left.type.localeCompare(right.type);
  });
}

function buildQueueTotals(
  queueGroups: Array<{ status: AutomationJobStatus; _count: { id: number } }>
) {
  const totals = {
    pending: 0,
    leased: 0,
    failed: 0,
    deadLetter: 0,
    cancelled: 0,
    succeeded: 0,
  };

  for (const group of queueGroups) {
    if (group.status === "PENDING") totals.pending += group._count.id;
    if (group.status === "LEASED") totals.leased += group._count.id;
    if (group.status === "FAILED") totals.failed += group._count.id;
    if (group.status === "DEAD_LETTER") totals.deadLetter += group._count.id;
    if (group.status === "CANCELLED") totals.cancelled += group._count.id;
    if (group.status === "SUCCEEDED") totals.succeeded += group._count.id;
  }

  return totals;
}

function buildReplyLatency(
  traces: Array<{ startedAt: Date | null; completedAt: Date | null }>,
  replySlaMs: number
) {
  const durations = traces
    .map((trace) =>
      trace.startedAt && trace.completedAt
        ? trace.completedAt.getTime() - trace.startedAt.getTime()
        : null
    )
    .filter((duration): duration is number => duration !== null && duration >= 0)
    .sort((left, right) => left - right);
  const p95ReplyMs =
    durations.length > 0
      ? durations[Math.ceil(durations.length * 0.95) - 1]
      : null;

  return {
    sampleSize: durations.length,
    p95ReplyMs,
    replySlaMs,
    slaStatus: p95ReplyMs !== null && p95ReplyMs > replySlaMs ? "degraded" : "ok",
  };
}

function mapDeadLetterJob(
  job: AutomationJobForRecovery,
  traceLinks: Awaited<ReturnType<typeof loadTraceLinks>>
) {
  const traceId = readTraceIdFromPayload(job.payload);
  const trace =
    traceLinks.byJobId.get(job.id) ||
    (traceId ? traceLinks.byTraceId.get(traceId) : null);
  const providerEventId = readProviderEventIdFromPayload(job.payload);

  return {
    id: job.id,
    type: job.type,
    status: job.status,
    attempts: job.attempts,
    maxAttempts: job.maxAttempts,
    runAt: job.runAt.toISOString(),
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
    lastError: redactError(job.lastError),
    lead: job.lead ? mapLead(job.lead) : null,
    leadHref: job.leadId ? `/dashboard/leads/${job.leadId}` : null,
    trace: trace
      ? {
          id: trace.id,
          status: trace.status,
          errorMessage: redactError(trace.errorMessage),
          href: `/dashboard/ai-traces/${trace.id}`,
        }
      : null,
    providerEventId,
    actions: {
      retry: true,
      cancel: true,
    },
  };
}

function mapProviderEvent(
  event: ProviderEvent,
  linkedJob: LinkedJobSnapshot | null,
  leadMap: Map<string, LeadSnapshot>
) {
  const leadId =
    linkedJob?.leadId || readLeadIdFromProviderPayload(event.provider, event.payload);
  const lead = leadId ? leadMap.get(leadId) || null : null;
  const replayable = isProviderEventReplayable(event.provider, linkedJob);

  return {
    id: event.id,
    provider: event.provider,
    eventType: event.eventType,
    status: event.processStatus,
    error: redactError(event.error),
    receivedAt: event.receivedAt.toISOString(),
    processedAt: event.processedAt?.toISOString() || null,
    lead: lead ? mapLead(lead) : null,
    leadHref: lead ? `/dashboard/leads/${lead.id}` : null,
    linkedJob,
    actions: {
      replay: replayable.ok,
      replayDisabledReason: replayable.reason,
    },
  };
}

function isProviderEventReplayable(
  provider: ProviderEventSource,
  linkedJob: LinkedJobSnapshot | null
) {
  if (linkedJob) {
    if (linkedJob.status === "SUCCEEDED") {
      return { ok: false, reason: "Linked job already succeeded." };
    }
    if (linkedJob.status === "LEASED") {
      return { ok: false, reason: "Linked job is running." };
    }
    return { ok: true, reason: null };
  }
  if (provider === "VAPI" || provider === "BOLNA") {
    return { ok: true, reason: null };
  }
  return {
    ok: false,
    reason: "WhatsApp events require a linked automation job for safe replay.",
  };
}

async function loadAutomationJobForRecovery(workspaceId: string, jobId: string) {
  return prisma.automationJob.findFirst({
    where: { id: jobId, workspaceId },
    include: {
      lead: {
        select: {
          id: true,
          name: true,
          whatsappName: true,
          whatsappPhone: true,
          status: true,
          score: true,
        },
      },
    },
  });
}

async function resetLinkedProviderAndTrace(
  job: AutomationJobForRecovery,
  action: "retry",
  now: Date
) {
  const providerEventId = readProviderEventIdFromPayload(job.payload);
  if (providerEventId) {
    await prisma.providerEvent
      .updateMany({
        where: { id: providerEventId, workspaceId: job.workspaceId },
        data: {
          processStatus: "PENDING",
          processedAt: null,
          error: null,
        },
      })
      .catch((error) => {
        logger.warn("resetLinkedProviderAndTrace.providerEventUpdateFailed", {
          jobId: job.id,
          providerEventId,
          error,
        });
      });
  }

  const traceId = readTraceIdFromPayload(job.payload);
  if (traceId) {
    await prisma.agentTurnTrace
      .updateMany({
        where: { id: traceId, workspaceId: job.workspaceId },
        data: {
          status: "QUEUED",
          startedAt: null,
          completedAt: null,
          errorStage: null,
          errorMessage: null,
        },
      })
      .catch((error) => {
        logger.warn("resetLinkedProviderAndTrace.traceUpdateFailed", {
          jobId: job.id,
          traceId,
          error,
        });
      });

    await recordAgentTurnTraceDiagnostics({
      traceId,
      diagnostics: {
        recovery: {
          action,
          at: now.toISOString(),
          jobId: job.id,
        },
      },
    }).catch((error) => {
      logger.warn("resetLinkedProviderAndTrace.traceDiagnosticsFailed", {
        jobId: job.id,
        traceId,
        error,
      });
    });
  }
}

async function createProviderEventReplayJob(event: ProviderEvent) {
  if (event.provider === "WHATSAPP") {
    throw new AutomationRecoveryError(
      409,
      "whatsapp_event_replay_requires_job",
      "WhatsApp provider events can only be replayed when a linked automation job exists."
    );
  }

  const leadId = readLeadIdFromProviderPayload(event.provider, event.payload);
  const payload = buildProviderReplayJobPayload(event);
  const type: AutomationJobType =
    event.provider === "VAPI" ? "PROCESS_VAPI_RESULT" : "PROCESS_AI_CALL_RESULT";
  const job = await enqueueAutomationJob({
    workspaceId: event.workspaceId || "",
    leadId,
    type,
    payload,
    priority: event.provider === "VAPI" ? 20 : 25,
    dedupeKey: `provider-event-replay:${event.id}`,
  });

  if (!job) {
    throw new AutomationRecoveryError(
      409,
      "provider_replay_job_missing",
      "Provider replay job could not be created or loaded."
    );
  }

  if (job.status === "DEAD_LETTER" || job.status === "FAILED") {
    const updatedPayload = buildRecoveryPayload(job.payload, {
      action: "provider_replay_retry",
      userId: "system",
      source: "dashboard_provider_event_replay",
      at: new Date(),
      previousStatus: job.status,
      previousAttempts: job.attempts,
      previousError: job.lastError,
    });
    return prisma.automationJob.update({
      where: { id: job.id },
      data: {
        status: "PENDING",
        attempts: 0,
        runAt: new Date(),
        leaseExpiresAt: null,
        lastError: null,
        payload: updatedPayload,
      },
    });
  }

  return job;
}

function buildProviderReplayJobPayload(event: ProviderEvent) {
  if (event.provider === "VAPI") {
    const payload = asRecord(event.payload);
    const message = asRecord(payload.message);
    if (!message.call) {
      throw new AutomationRecoveryError(
        409,
        "vapi_replay_payload_invalid",
        "Vapi replay requires a stored message payload with a call id."
      );
    }
    return sanitizeJsonValue({
      message,
      providerEventId: event.id,
      replay: {
        source: "dashboard_provider_event_replay",
        queuedAt: new Date().toISOString(),
      },
    }) as Prisma.InputJsonValue;
  }

  return sanitizeJsonValue({
    provider: "BOLNA",
    message: event.payload,
    providerEventId: event.id,
    replay: {
      source: "dashboard_provider_event_replay",
      queuedAt: new Date().toISOString(),
    },
  }) as Prisma.InputJsonValue;
}

function buildRecoveryPayload(
  payload: Prisma.JsonValue,
  input: {
    action: string;
    userId: string;
    source: string;
    at: Date;
    previousStatus: AutomationJobStatus;
    previousAttempts: number;
    previousError: string | null;
    reason?: string;
  }
) {
  const current = asRecord(payload);
  const previousRecovery = asRecord(current.recovery);
  const history = Array.isArray(previousRecovery.history)
    ? previousRecovery.history.slice(-9)
    : [];

  return sanitizeJsonValue({
    ...current,
    recovery: {
      ...previousRecovery,
      lastAction: input.action,
      lastActionAt: input.at.toISOString(),
      lastActionByUserId: input.userId,
      source: input.source,
      reason: input.reason || null,
      history: [
        ...history,
        {
          action: input.action,
          at: input.at.toISOString(),
          byUserId: input.userId,
          source: input.source,
          previousStatus: input.previousStatus,
          previousAttempts: input.previousAttempts,
          previousError: redactError(input.previousError),
          reason: input.reason || null,
        },
      ],
    },
  }) as Prisma.InputJsonValue;
}

async function recordRecoveryTimeline(
  job: AutomationJobForRecovery,
  input: {
    action: "retried" | "cancelled";
    userId: string;
    source: string;
    details: Record<string, unknown>;
  }
) {
  if (!job.leadId) {
    return;
  }

  await recordLeadTimelineEvent({
    workspaceId: job.workspaceId,
    leadId: job.leadId,
    type: "NOTE_ADDED",
    source: input.source,
    summary: `Automation job ${job.type.toLowerCase()} was ${input.action} from Control Room.`,
    details: sanitizeJsonValue({
      jobId: job.id,
      jobType: job.type,
      userId: input.userId,
      ...input.details,
    }) as Prisma.InputJsonValue,
  }).catch((error) => {
    logger.warn("recordRecoveryTimeline.failed", {
      jobId: job.id,
      leadId: job.leadId,
      action: input.action,
      error,
    });
  });
}

async function recordProviderReplayTimeline(
  event: ProviderEvent,
  job: Pick<AutomationJob, "id" | "type" | "leadId" | "workspaceId">,
  userId: string,
  action: "queued" | "redispatched"
) {
  if (!job.leadId) {
    return;
  }

  await recordLeadTimelineEvent({
    workspaceId: job.workspaceId,
    leadId: job.leadId,
    type: "NOTE_ADDED",
    source: "PROVIDER_EVENT_RECOVERY",
    summary: `${event.provider} provider event was ${action} from Control Room.`,
    details: sanitizeJsonValue({
      providerEventId: event.id,
      provider: event.provider,
      eventType: event.eventType,
      jobId: job.id,
      jobType: job.type,
      userId,
      action,
    }) as Prisma.InputJsonValue,
  }).catch((error) => {
    logger.warn("recordProviderReplayTimeline.failed", {
      providerEventId: event.id,
      jobId: job.id,
      leadId: job.leadId,
      error,
    });
  });
}

function mapLinkedJob(job: AutomationJob): LinkedJobSnapshot {
  return {
    id: job.id,
    type: job.type,
    status: job.status,
    leadId: job.leadId || null,
    lastError: redactError(job.lastError),
    updatedAt: job.updatedAt.toISOString(),
  };
}

function mapJobActionSnapshot(job: AutomationJob) {
  return {
    id: job.id,
    type: job.type,
    status: job.status,
    leadId: job.leadId,
    attempts: job.attempts,
    maxAttempts: job.maxAttempts,
    runAt: job.runAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  };
}

function mapLead(lead: LeadSnapshot) {
  return {
    id: lead.id,
    name: lead.name,
    whatsappName: lead.whatsappName,
    whatsappPhone: lead.whatsappPhone,
    status: lead.status,
    score: lead.score,
  };
}

function readProviderEventIdFromPayload(payload: unknown) {
  const record = asRecord(payload);
  return readString(record.providerEventId);
}

function readTraceIdFromPayload(payload: unknown) {
  const record = asRecord(payload);
  return readString(record.traceId);
}

function readLeadIdFromProviderPayload(
  provider: ProviderEventSource,
  payload: unknown
) {
  const record = asRecord(payload);
  if (provider === "VAPI") {
    const message = asRecord(record.message);
    const call = asRecord(message.call);
    const metadata = asRecord(call.metadata);
    return readString(metadata.leadId);
  }
  if (provider === "BOLNA") {
    const metadata = {
      ...asRecord(record.metadata),
      ...asRecord(record.user_data),
      ...asRecord(record.userData),
      ...asRecord(record.context_details),
      ...asRecord(record.contextDetails),
    };
    return readString(metadata.leadId) || readString(metadata.lead_id);
  }
  return null;
}

function normalizeRecoveryReason(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().slice(0, 240);
}

function redactError(value: string | null | undefined) {
  if (!value) {
    return null;
  }
  const redacted = redactSensitiveText(value);
  return redacted.length > 300 ? `${redacted.slice(0, 297)}...` : redacted;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function sanitizeJsonValue(value: unknown): unknown {
  if (value === undefined || value === null) {
    return null;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJsonValue(entry));
  }
  if (typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (entry === undefined) {
        continue;
      }
      output[key] = sanitizeJsonValue(entry);
    }
    return output;
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  return String(value);
}
