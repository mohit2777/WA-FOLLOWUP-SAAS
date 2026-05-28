import type { Consultant, Prisma } from "@prisma/client";

import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "consultants" });
const ROUTING_POLICY_ID = "least-loaded-active-v1";
const HANDOFF_SLA_HOURS = 2;
const STALE_ACTIVE_LEAD_HOURS = 48;

const TERMINAL_LEAD_STATUSES = new Set([
  "CONVERTED",
  "LOST",
  "NOT_INTERESTED",
]);

export class ConsultantOperationError extends Error {
  statusCode: number;
  code: string;

  constructor(
    message: string,
    statusCode = 400,
    code = "consultant_operation_failed"
  ) {
    super(message);
    this.name = "ConsultantOperationError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export type ConsultantCapacity = {
  maxActiveLeads: number | null;
  maxDailyHandoffs: number | null;
  workingHoursNote: string | null;
  routingNotes: string | null;
};

export type ConsultantSnapshot = Pick<
  Consultant,
  "id" | "name" | "email" | "phone" | "title" | "bio" | "isActive"
>;

export function formatConsultantForPrompt(
  consultant?: ConsultantSnapshot | null
) {
  if (!consultant) {
    return "No consultant is assigned yet.";
  }

  return [
    `Name: ${consultant.name}`,
    consultant.title ? `Role: ${consultant.title}` : "",
    consultant.phone ? `Phone: ${consultant.phone}` : "",
    consultant.email ? `Email: ${consultant.email}` : "",
    consultant.bio ? `Notes: ${consultant.bio}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function assignConsultantToLead(input: {
  workspaceId: string;
  leadId: string;
  consultantId?: string | null;
  force?: boolean;
  assignedByUserId?: string | null;
  reason?: string;
}) {
  const existingLead = await prisma.lead.findFirst({
    where: { id: input.leadId, workspaceId: input.workspaceId },
    select: {
      id: true,
      assignedConsultantId: true,
      assignedConsultantAt: true,
      assignedConsultant: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          title: true,
          bio: true,
          isActive: true,
        },
      },
    },
  });

  if (!existingLead) {
    throw new Error("Lead not found in workspace.");
  }

  if (existingLead.assignedConsultant && !input.force && !input.consultantId) {
    return {
      consultant: existingLead.assignedConsultant,
      assigned: false,
      reason: "already_assigned" as const,
      routing: {
        policy: getConsultantRoutingPolicy(),
        previousConsultantId: existingLead.assignedConsultant.id,
        selectedConsultantId: existingLead.assignedConsultant.id,
        selectionReason: "Lead already had an assigned consultant.",
      },
    };
  }

  const manualSelection = input.consultantId
    ? await prisma.consultant.findFirst({
        where: {
          id: input.consultantId,
          workspaceId: input.workspaceId,
          isActive: true,
        },
        select: consultantSelect,
      })
    : null;
  const automaticSelection = input.consultantId
    ? null
    : await selectLeastLoadedConsultant(input.workspaceId);
  const consultant = manualSelection || automaticSelection?.consultant || null;
  const routing = input.consultantId
    ? {
        policy: getConsultantRoutingPolicy(),
        previousConsultantId: existingLead.assignedConsultantId,
        selectedConsultantId: consultant?.id || null,
        selectionReason: consultant
          ? "Manual consultant override from workspace operator."
          : "Requested consultant was not active or not in this workspace.",
        mode: "manual",
      }
    : automaticSelection?.routing
      ? {
          ...automaticSelection.routing,
          previousConsultantId: existingLead.assignedConsultantId,
        }
      : {
          policy: getConsultantRoutingPolicy(),
          previousConsultantId: existingLead.assignedConsultantId,
          selectedConsultantId: null,
          selectionReason: "No active consultant was available.",
          mode: "automatic",
        };

  if (!consultant) {
    logger.info("assignConsultantToLead.noActiveConsultant", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      requestedConsultantId: input.consultantId || null,
    });
    return {
      consultant: null,
      assigned: false,
      reason: "no_active_consultant" as const,
      routing,
    };
  }

  if (existingLead.assignedConsultantId === consultant.id && !input.force) {
    return {
      consultant,
      assigned: false,
      reason: "already_assigned_to_requested_consultant" as const,
      routing: {
        ...routing,
        previousConsultantId: existingLead.assignedConsultantId,
        selectedConsultantId: consultant.id,
        selectionReason: "Lead is already assigned to the selected consultant.",
      },
    };
  }

  const assignedAt = new Date();
  await prisma.lead.update({
    where: { id: input.leadId },
    data: {
      assignedConsultantId: consultant.id,
      assignedConsultantAt: assignedAt,
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "NOTE_ADDED",
    source: "CONSULTANT_ASSIGNMENT",
    summary: `Assigned consultant: ${consultant.name}.`,
    details: {
      action: "assigned",
      consultantId: consultant.id,
      consultantName: consultant.name,
      previousConsultantId: existingLead.assignedConsultantId,
      previousAssignedAt: existingLead.assignedConsultantAt?.toISOString() || null,
      assignedAt: assignedAt.toISOString(),
      assignedByUserId: input.assignedByUserId || null,
      reason: input.reason || "deterministic_routing",
      routing,
    },
  });

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "light",
  }).catch((error) => {
    logger.warn("assignConsultantToLead.memoryRefreshFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      consultantId: consultant.id,
      error,
    });
  });

  return {
    consultant,
    assigned: true,
    reason: "assigned" as const,
    routing,
  };
}

export async function unassignConsultantFromLead(input: {
  workspaceId: string;
  leadId: string;
  assignedByUserId?: string | null;
}) {
  const lead = await prisma.lead.findFirst({
    where: { id: input.leadId, workspaceId: input.workspaceId },
    select: {
      id: true,
      assignedConsultant: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!lead) {
    throw new Error("Lead not found in workspace.");
  }

  if (!lead.assignedConsultant) {
    return { unassigned: false };
  }

  await prisma.lead.update({
    where: { id: input.leadId },
    data: {
      assignedConsultantId: null,
      assignedConsultantAt: null,
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "NOTE_ADDED",
    source: "CONSULTANT_ASSIGNMENT",
    summary: `Removed consultant assignment from ${lead.assignedConsultant.name}.`,
    details: {
      action: "unassigned",
      consultantId: lead.assignedConsultant.id,
      consultantName: lead.assignedConsultant.name,
      assignedByUserId: input.assignedByUserId || null,
      reason: "manual_unassign",
    },
  });

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "light",
  }).catch(() => {});

  return { unassigned: true };
}

export async function getConsultantForWorkspaceUser(input: {
  workspaceId: string;
  userId: string;
  userEmail?: string | null;
}) {
  return (
    (await prisma.consultant.findFirst({
      where: {
        workspaceId: input.workspaceId,
        userId: input.userId,
        isActive: true,
      },
      select: consultantSelect,
    })) ||
    (input.userEmail
      ? await prisma.consultant.findFirst({
          where: {
            workspaceId: input.workspaceId,
            email: { equals: input.userEmail, mode: "insensitive" },
            isActive: true,
          },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: consultantSelect,
        })
      : null)
  );
}

export async function claimConsultantHandoff(input: {
  workspaceId: string;
  leadId: string;
  consultantId: string;
  userId?: string | null;
  action?: "claim" | "accept";
}) {
  const [lead, consultant] = await Promise.all([
    prisma.lead.findFirst({
      where: { id: input.leadId, workspaceId: input.workspaceId },
      select: {
        id: true,
        assignedConsultantId: true,
        assignedConsultant: {
          select: {
            id: true,
            name: true,
          },
        },
        automationState: {
          select: {
            status: true,
            handoffReason: true,
            metadata: true,
            updatedAt: true,
          },
        },
      },
    }),
    prisma.consultant.findFirst({
      where: {
        id: input.consultantId,
        workspaceId: input.workspaceId,
        isActive: true,
      },
      select: consultantSelect,
    }),
  ]);

  if (!lead) {
    throw new ConsultantOperationError("Lead not found.", 404, "lead_not_found");
  }
  if (!consultant) {
    throw new ConsultantOperationError(
      "Active consultant profile not found.",
      404,
      "consultant_not_found"
    );
  }
  if (lead.automationState?.status !== "HANDOFF_REQUIRED") {
    throw new ConsultantOperationError(
      "Lead does not have an open handoff.",
      409,
      "handoff_not_open"
    );
  }
  if (
    lead.assignedConsultantId &&
    lead.assignedConsultantId !== input.consultantId
  ) {
    throw new ConsultantOperationError(
      "This handoff is already assigned to another consultant.",
      409,
      "handoff_assigned_to_another_consultant"
    );
  }

  const assignment = lead.assignedConsultantId
    ? {
        consultant,
        assigned: false,
        reason: "already_assigned_to_requested_consultant" as const,
      }
    : await assignConsultantToLead({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        consultantId: input.consultantId,
        force: true,
        assignedByUserId: input.userId || null,
        reason: "handoff_claim",
      });

  const now = new Date();
  const handoffAction = input.action === "accept" ? "accepted" : "claimed";
  const previousMetadata = asRecord(lead.automationState.metadata);
  const handoffMetadata = {
    ...asRecord(previousMetadata.handoff),
    status: "ACCEPTED",
    action: handoffAction,
    consultantId: consultant.id,
    consultantName: consultant.name,
    acceptedAt: now.toISOString(),
    acceptedByUserId: input.userId || null,
    handoffRequestedAt: lead.automationState.updatedAt.toISOString(),
    reason: lead.automationState.handoffReason || null,
  };

  await touchLeadAutomationState({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    status: "HANDOFF_REQUIRED",
    patch: {
      replyRequired: false,
      metadata: compactJsonObject({
        ...previousMetadata,
        handoff: handoffMetadata,
      }),
      lastAiDecision: compactJsonObject({
        source: "consultant_operations",
        action: `handoff_${handoffAction}`,
        consultantId: consultant.id,
        userId: input.userId || null,
      }),
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "HANDOFF_CHANGED",
    source: "CONSULTANT_HANDOFF",
    summary: `${consultant.name} ${handoffAction} the human handoff.`,
    details: compactJsonObject({
      action: handoffAction,
      consultantId: consultant.id,
      consultantName: consultant.name,
      assignedByUserId: input.userId || null,
      handoffRequestedAt: lead.automationState.updatedAt.toISOString(),
      acceptedAt: now.toISOString(),
      handoffReason: lead.automationState.handoffReason || null,
      assignment,
    }),
  });

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "light",
  }).catch((error) => {
    logger.warn("claimConsultantHandoff.memoryRefreshFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      consultantId: consultant.id,
      error,
    });
  });

  return {
    leadId: input.leadId,
    consultant,
    handoff: handoffMetadata,
  };
}

export async function resolveConsultantHandoff(input: {
  workspaceId: string;
  leadId: string;
  consultantId: string;
  userId?: string | null;
  resolutionNote?: string | null;
}) {
  const lead = await prisma.lead.findFirst({
    where: { id: input.leadId, workspaceId: input.workspaceId },
    select: {
      id: true,
      assignedConsultantId: true,
      assignedConsultant: {
        select: {
          id: true,
          name: true,
        },
      },
      automationState: {
        select: {
          status: true,
          handoffReason: true,
          metadata: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!lead) {
    throw new ConsultantOperationError("Lead not found.", 404, "lead_not_found");
  }
  if (lead.assignedConsultantId !== input.consultantId) {
    throw new ConsultantOperationError(
      "Only the assigned consultant can resolve this handoff.",
      403,
      "handoff_consultant_mismatch"
    );
  }
  if (lead.automationState?.status !== "HANDOFF_REQUIRED") {
    throw new ConsultantOperationError(
      "Lead does not have an open handoff.",
      409,
      "handoff_not_open"
    );
  }

  const now = new Date();
  const previousMetadata = asRecord(lead.automationState.metadata);
  const handoffMetadata = {
    ...asRecord(previousMetadata.handoff),
    status: "RESOLVED",
    action: "resolved",
    resolvedAt: now.toISOString(),
    resolvedByUserId: input.userId || null,
    consultantId: input.consultantId,
    resolutionNote: normalizeOptionalText(input.resolutionNote),
  };

  await touchLeadAutomationState({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    status: "ACTIVE",
    patch: {
      handoffReason: null,
      replyRequired: false,
      nextActionAt: null,
      metadata: compactJsonObject({
        ...previousMetadata,
        handoff: handoffMetadata,
      }),
      lastAiDecision: compactJsonObject({
        source: "consultant_operations",
        action: "handoff_resolved",
        consultantId: input.consultantId,
        userId: input.userId || null,
      }),
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "HANDOFF_CHANGED",
    source: "CONSULTANT_HANDOFF",
    summary: `${lead.assignedConsultant?.name || "Consultant"} resolved the human handoff.`,
    details: compactJsonObject({
      action: "resolved",
      consultantId: input.consultantId,
      consultantName: lead.assignedConsultant?.name || null,
      resolvedByUserId: input.userId || null,
      resolvedAt: now.toISOString(),
      handoffReason: lead.automationState.handoffReason || null,
      resolutionNote: normalizeOptionalText(input.resolutionNote),
    }),
  });

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "light",
  }).catch((error) => {
    logger.warn("resolveConsultantHandoff.memoryRefreshFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      consultantId: input.consultantId,
      error,
    });
  });

  return {
    leadId: input.leadId,
    consultantId: input.consultantId,
    handoff: handoffMetadata,
  };
}

export function getConsultantRoutingPolicy() {
  return {
    id: ROUTING_POLICY_ID,
    name: "Least-loaded active consultant",
    assignmentRule:
      "Automatic routing picks the active consultant with the fewest non-terminal assigned leads.",
    tieBreakers: ["Lower sort order", "Earlier consultant profile"],
    capacityMode:
      "Capacity is visible for operators in this phase but is not yet enforced by automatic routing.",
    handoffSlaHours: HANDOFF_SLA_HOURS,
    staleActiveLeadHours: STALE_ACTIVE_LEAD_HOURS,
  };
}

export async function getConsultantOperationsOverview(workspaceId: string) {
  const now = new Date();
  const handoffSlaCutoff = new Date(
    now.getTime() - HANDOFF_SLA_HOURS * 60 * 60 * 1000
  );
  const staleLeadCutoff = new Date(
    now.getTime() - STALE_ACTIVE_LEAD_HOURS * 60 * 60 * 1000
  );
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);

  const [consultants, handoffEvents, unassignedOpenHandoffs] = await Promise.all([
    prisma.consultant.findMany({
      where: { workspaceId },
      orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        assignedLeads: {
          select: {
            id: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            assignedConsultantAt: true,
            automationState: {
              select: {
                status: true,
                updatedAt: true,
                metadata: true,
              },
            },
          },
        },
        bookings: {
          select: {
            id: true,
            status: true,
            createdAt: true,
            startTime: true,
          },
        },
        _count: {
          select: {
            assignedLeads: true,
            bookings: true,
          },
        },
      },
    }),
    prisma.leadTimelineEvent.findMany({
      where: {
        workspaceId,
        source: "CONSULTANT_HANDOFF",
      },
      orderBy: { occurredAt: "desc" },
      take: 1000,
      select: {
        details: true,
        occurredAt: true,
      },
    }),
    prisma.lead.count({
      where: {
        workspaceId,
        assignedConsultantId: null,
        automationState: {
          is: {
            status: "HANDOFF_REQUIRED",
          },
        },
      },
    }),
  ]);

  const rows = consultants.map((consultant) => {
    const { assignedLeads, bookings, ...consultantSummary } = consultant;
    const capacity = readConsultantCapacity(consultant.metadata);
    const activeLeads = assignedLeads.filter(
      (lead) => !TERMINAL_LEAD_STATUSES.has(lead.status)
    );
    const openHandoffs = activeLeads.filter(
      (lead) => lead.automationState?.status === "HANDOFF_REQUIRED"
    );
    const overdueHandoffs = openHandoffs.filter(
      (lead) =>
        lead.automationState?.updatedAt &&
        lead.automationState.updatedAt <= handoffSlaCutoff
    );
    const staleActiveLeads = activeLeads.filter(
      (lead) =>
        lead.automationState?.status !== "HANDOFF_REQUIRED" &&
        lead.updatedAt <= staleLeadCutoff
    );
    const assignedToday = assignedLeads.filter(
      (lead) =>
        lead.assignedConsultantAt && lead.assignedConsultantAt >= dayStart
    );
    const handoffEventsForConsultant = handoffEvents.filter((event) => {
      const details = asRecord(event.details);
      return details.consultantId === consultant.id;
    });
    const acceptedEvents = handoffEventsForConsultant.filter((event) => {
      const action = readString(asRecord(event.details).action);
      return action === "accepted" || action === "claimed";
    });
    const resolvedEvents = handoffEventsForConsultant.filter(
      (event) => readString(asRecord(event.details).action) === "resolved"
    );
    const convertedLeads = assignedLeads.filter(
      (lead) => lead.status === "CONVERTED"
    );
    const completedBookings = bookings.filter(
      (booking) => booking.status === "COMPLETED"
    );
    const noShowBookings = bookings.filter(
      (booking) => booking.status === "NO_SHOW"
    );
    const upcomingBookings = bookings.filter(
      (booking) =>
        booking.status === "CONFIRMED" && booking.startTime.getTime() >= now.getTime()
    );

    return {
      ...consultantSummary,
      capacity,
      routingLoad: {
        activeLeadCount: activeLeads.length,
        openHandoffCount: openHandoffs.length,
        overdueHandoffCount: overdueHandoffs.length,
        staleActiveLeadCount: staleActiveLeads.length,
        assignedTodayCount: assignedToday.length,
        upcomingBookingCount: upcomingBookings.length,
        capacityState: getCapacityState(activeLeads.length, capacity),
      },
      performance: {
        assignedLeads: assignedLeads.length,
        activeLeads: activeLeads.length,
        handoffsReceived: openHandoffs.length + acceptedEvents.length,
        handoffsAccepted: acceptedEvents.length,
        handoffsResolved: resolvedEvents.length,
        averageTimeToFirstActionMinutes:
          averageTimeToFirstActionMinutes(acceptedEvents),
        bookingsCreated: bookings.length,
        completedBookings: completedBookings.length,
        noShowBookings: noShowBookings.length,
        convertedLeads: convertedLeads.length,
        conversionRate: percentage(
          convertedLeads.length,
          Math.max(assignedLeads.length, 1)
        ),
        missedOrOverdueLeads: overdueHandoffs.length + staleActiveLeads.length,
      },
    };
  });

  const activeRows = rows.filter((row) => row.isActive);
  const activeLoads = activeRows.map((row) => row.routingLoad.activeLeadCount);
  const minLoad = activeLoads.length ? Math.min(...activeLoads) : 0;
  const maxLoad = activeLoads.length ? Math.max(...activeLoads) : 0;
  const leastLoaded = activeRows
    .filter((row) => row.routingLoad.activeLeadCount === minLoad)
    .map((row) => row.name);
  const mostLoaded = activeRows
    .filter((row) => row.routingLoad.activeLeadCount === maxLoad)
    .map((row) => row.name);

  return {
    routingPolicy: getConsultantRoutingPolicy(),
    fairnessReport: {
      activeConsultants: activeRows.length,
      inactiveConsultants: rows.length - activeRows.length,
      activeLoadSpread: maxLoad - minLoad,
      leastLoaded,
      mostLoaded,
      unassignedOpenHandoffs,
      overCapacityConsultants: activeRows.filter(
        (row) => row.routingLoad.capacityState === "OVER_CAPACITY"
      ).length,
    },
    consultants: rows,
  };
}

export function normalizeConsultantPayload(body: unknown) {
  const record = asRecord(body);
  const name = readString(record.name);
  const email = readString(record.email);
  const phone = readString(record.phone);
  const title = readString(record.title);
  const bio = readString(record.bio);
  const userId = readString(record.userId);
  const sortOrder = Number(record.sortOrder);
  const capacityMetadata = buildCapacityMetadata(record);
  const explicitMetadata = asJsonObject(record.metadata);

  return {
    name,
    email: email || null,
    phone: phone || null,
    title: title || null,
    bio: bio || null,
    userId: userId || null,
    isActive:
      typeof record.isActive === "boolean" ? record.isActive : undefined,
    sortOrder: Number.isFinite(sortOrder) ? Math.round(sortOrder) : undefined,
    metadata:
      explicitMetadata || capacityMetadata
        ? compactJsonObject({
            ...(explicitMetadata || {}),
            ...(capacityMetadata || {}),
          })
        : undefined,
  };
}

const consultantSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  title: true,
  bio: true,
  isActive: true,
  metadata: true,
} satisfies Prisma.ConsultantSelect;

async function selectLeastLoadedConsultant(workspaceId: string) {
  const consultants = await prisma.consultant.findMany({
    where: {
      workspaceId,
      isActive: true,
    },
    select: {
      ...consultantSelect,
      sortOrder: true,
      createdAt: true,
      _count: {
        select: {
          assignedLeads: {
            where: {
              status: {
                notIn: ["CONVERTED", "LOST", "NOT_INTERESTED"],
              },
            },
          },
        },
      },
    },
  });

  const ranked = consultants
    .sort((a, b) => {
      const load = a._count.assignedLeads - b._count.assignedLeads;
      if (load !== 0) return load;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.createdAt.getTime() - b.createdAt.getTime();
    })
    .map(({ _count, sortOrder, createdAt, ...consultant }) => ({
      consultant,
      activeLeadCount: _count.assignedLeads,
      sortOrder,
      createdAt,
      capacity: readConsultantCapacity(consultant.metadata),
      capacityState: getCapacityState(
        _count.assignedLeads,
        readConsultantCapacity(consultant.metadata)
      ),
    }));

  const selected = ranked[0] || null;
  if (!selected) return null;

  return {
    consultant: selected.consultant,
    routing: {
      policy: getConsultantRoutingPolicy(),
      previousConsultantId: null,
      selectedConsultantId: selected.consultant.id,
      selectionReason:
        "Selected by fewest non-terminal assigned leads, then sort order, then profile age.",
      mode: "automatic",
      selectedLoad: {
        activeLeadCount: selected.activeLeadCount,
        sortOrder: selected.sortOrder,
        capacity: selected.capacity,
        capacityState: selected.capacityState,
      },
      candidateLoads: ranked.slice(0, 10).map((candidate) => ({
        consultantId: candidate.consultant.id,
        consultantName: candidate.consultant.name,
        activeLeadCount: candidate.activeLeadCount,
        sortOrder: candidate.sortOrder,
        capacity: candidate.capacity,
        capacityState: candidate.capacityState,
      })),
    },
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeOptionalText(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asJsonObject(value: unknown): Prisma.InputJsonObject | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  return value as Prisma.InputJsonObject;
}

export function readConsultantCapacity(metadata: unknown): ConsultantCapacity {
  const record = asRecord(metadata);
  const capacity = asRecord(record.routingCapacity);
  return {
    maxActiveLeads: readNullablePositiveInteger(capacity.maxActiveLeads),
    maxDailyHandoffs: readNullablePositiveInteger(capacity.maxDailyHandoffs),
    workingHoursNote: normalizeOptionalText(capacity.workingHoursNote),
    routingNotes: normalizeOptionalText(capacity.routingNotes),
  };
}

function buildCapacityMetadata(record: Record<string, unknown>) {
  const hasCapacityField = [
    "maxActiveLeads",
    "maxDailyHandoffs",
    "workingHoursNote",
    "routingNotes",
  ].some((key) => Object.prototype.hasOwnProperty.call(record, key));

  if (!hasCapacityField) {
    return undefined;
  }

  return {
    routingCapacity: compactJsonObject({
      maxActiveLeads: readNullablePositiveInteger(record.maxActiveLeads),
      maxDailyHandoffs: readNullablePositiveInteger(record.maxDailyHandoffs),
      workingHoursNote: normalizeOptionalText(record.workingHoursNote),
      routingNotes: normalizeOptionalText(record.routingNotes),
    }),
  };
}

function readNullablePositiveInteger(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.round(parsed);
}

function getCapacityState(activeLeadCount: number, capacity: ConsultantCapacity) {
  if (!capacity.maxActiveLeads) return "NOT_SET";
  return activeLeadCount > capacity.maxActiveLeads ? "OVER_CAPACITY" : "OK";
}

function percentage(numerator: number, denominator: number) {
  if (!denominator) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function averageTimeToFirstActionMinutes(
  events: Array<{ details: Prisma.JsonValue; occurredAt: Date }>
) {
  const durations = events
    .map((event) => {
      const details = asRecord(event.details);
      const requestedAt = readDate(details.handoffRequestedAt);
      return requestedAt
        ? Math.max(0, event.occurredAt.getTime() - requestedAt.getTime())
        : null;
    })
    .filter((value): value is number => typeof value === "number");

  if (durations.length === 0) return null;
  const averageMs = durations.reduce((sum, value) => sum + value, 0) / durations.length;
  return Math.round(averageMs / 6000) / 10;
}

function readDate(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function compactJsonObject(value: Record<string, unknown>): Prisma.InputJsonObject {
  return Object.entries(value).reduce((acc, [key, entry]) => {
    if (entry !== undefined) {
      acc[key] = entry as Prisma.InputJsonValue;
    }
    return acc;
  }, {} as Record<string, Prisma.InputJsonValue>) as Prisma.InputJsonObject;
}
