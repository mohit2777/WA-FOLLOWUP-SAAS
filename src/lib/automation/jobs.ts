import { Prisma, type AutomationJob, type AutomationJobType } from "@prisma/client";

import { prisma } from "@/lib/db";

const DEFAULT_LEASE_MS = 4 * 60 * 1000;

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
  try {
    return await prisma.automationJob.create({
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
  } catch (error) {
    if (
      input.dedupeKey &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return prisma.automationJob.findUnique({
        where: { dedupeKey: input.dedupeKey },
      });
    }
    throw error;
  }
}

export async function leaseDueAutomationJobs(limit = 10, leaseMs = DEFAULT_LEASE_MS) {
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
    take: limit,
  });

  const leased: AutomationJob[] = [];

  for (const candidate of candidates) {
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

  return leased;
}

export async function completeAutomationJob(jobId: string) {
  await prisma.automationJob.update({
    where: { id: jobId },
    data: {
      status: "SUCCEEDED",
      leaseExpiresAt: null,
      lastError: null,
    },
  });
}

export async function failAutomationJob(job: AutomationJob, error: unknown) {
  const attempts = job.attempts + 1;
  const message = error instanceof Error ? error.message : "Unknown automation error";
  const hasAttemptsLeft = attempts < job.maxAttempts;
  const retryDelayMinutes = Math.min(30, Math.max(1, attempts * 2));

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

      return { event, duplicate: true as const };
    }
    throw error;
  }
}

export async function markProviderEventProcessed(eventId: string) {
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
  await prisma.providerEvent.update({
    where: { id: eventId },
    data: {
      processStatus: "FAILED",
      error: error instanceof Error ? error.message : "Unknown provider event error",
    },
  });
}
