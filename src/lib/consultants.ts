import type { Consultant, Prisma } from "@prisma/client";

import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "consultants" });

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
    };
  }

  const consultant = input.consultantId
    ? await prisma.consultant.findFirst({
        where: {
          id: input.consultantId,
          workspaceId: input.workspaceId,
          isActive: true,
        },
        select: consultantSelect,
      })
    : await pickLeastLoadedConsultant(input.workspaceId);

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
    };
  }

  if (existingLead.assignedConsultantId === consultant.id && !input.force) {
    return {
      consultant,
      assigned: false,
      reason: "already_assigned_to_requested_consultant" as const,
    };
  }

  await prisma.lead.update({
    where: { id: input.leadId },
    data: {
      assignedConsultantId: consultant.id,
      assignedConsultantAt: new Date(),
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "NOTE_ADDED",
    source: "CONSULTANT_ASSIGNMENT",
    summary: `Assigned consultant: ${consultant.name}.`,
    details: {
      consultantId: consultant.id,
      consultantName: consultant.name,
      assignedByUserId: input.assignedByUserId || null,
      reason: input.reason || "deterministic_routing",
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

export function normalizeConsultantPayload(body: unknown) {
  const record = asRecord(body);
  const name = readString(record.name);
  const email = readString(record.email);
  const phone = readString(record.phone);
  const title = readString(record.title);
  const bio = readString(record.bio);
  const userId = readString(record.userId);
  const sortOrder = Number(record.sortOrder);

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
    metadata: asJsonObject(record.metadata),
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
} satisfies Prisma.ConsultantSelect;

async function pickLeastLoadedConsultant(workspaceId: string) {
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

  return consultants
    .sort((a, b) => {
      const load = a._count.assignedLeads - b._count.assignedLeads;
      if (load !== 0) return load;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.createdAt.getTime() - b.createdAt.getTime();
    })
    .map(({ _count, sortOrder, createdAt, ...consultant }) => consultant)[0] || null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function asJsonObject(value: unknown): Prisma.InputJsonObject | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  return value as Prisma.InputJsonObject;
}
