import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import {
  REAL_ESTATE_DATA_POINT_KEYS,
  REAL_ESTATE_QUALIFICATION_METADATA_KEY,
  type RealEstateDataPointKey,
} from "@/lib/real-estate/qualification-contract";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

const leadInclude = {
  bookings: {
    orderBy: { startTime: "asc" },
    take: 3,
  },
  callLogs: {
    orderBy: { createdAt: "desc" },
    take: 2,
  },
  conversations: {
    orderBy: { updatedAt: "desc" },
    take: 1,
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  },
  automationState: {
    select: {
      status: true,
      handoffReason: true,
      nextActionAt: true,
      updatedAt: true,
    },
  },
} satisfies Prisma.LeadInclude;

type ConsultantDeskLead = Prisma.LeadGetPayload<{
  include: typeof leadInclude;
}>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readDataPointKeys(value: unknown): RealEstateDataPointKey[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const allowed = new Set<string>(REAL_ESTATE_DATA_POINT_KEYS);
  return Array.from(
    new Set(
      value
        .map((entry) => String(entry).trim())
        .filter((entry): entry is RealEstateDataPointKey => allowed.has(entry))
    )
  );
}

function buildQualificationIntelligence(metadata: unknown) {
  const metadataRecord = isRecord(metadata) ? metadata : {};
  const raw = isRecord(metadataRecord[REAL_ESTATE_QUALIFICATION_METADATA_KEY])
    ? metadataRecord[REAL_ESTATE_QUALIFICATION_METADATA_KEY]
    : {};
  const rawDataPoints = isRecord(raw.dataPoints) ? raw.dataPoints : {};
  const dataPoints = REAL_ESTATE_DATA_POINT_KEYS.reduce(
    (acc, key) => {
      acc[key] = readString(rawDataPoints[key]);
      return acc;
    },
    {} as Record<RealEstateDataPointKey, string | null>
  );

  return {
    message: readString(raw.message),
    intent: readString(raw.intent),
    summary: readString(raw.summary),
    dataPoints,
    missingDataPoints: readDataPointKeys(raw.missingDataPoints),
    askedFor: readDataPointKeys(raw.askedFor),
    consultantNextBestAction: readString(raw.consultantNextBestAction),
    shouldTriggerCall:
      typeof raw.shouldTriggerCall === "boolean" ? raw.shouldTriggerCall : null,
    updatedAt: readString(raw.updatedAt),
  };
}

function enrichLeadForDesk(lead: ConsultantDeskLead) {
  return {
    ...lead,
    qualificationIntelligence: buildQualificationIntelligence(lead.metadata),
  };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }

  const include = {
    assignedLeads: {
      orderBy: [{ updatedAt: "desc" }],
      take: 100,
      include: leadInclude,
    },
    bookings: {
      where: {
        startTime: { gte: new Date() },
        status: "CONFIRMED",
      },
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
      orderBy: { startTime: "asc" },
      take: 100,
    },
  } satisfies Prisma.ConsultantInclude;

  const consultant =
    (await prisma.consultant.findFirst({
      where: {
        workspaceId: membership.workspaceId,
        userId: user.id!,
        isActive: true,
      },
      include,
    })) ||
    (user.email
      ? await prisma.consultant.findFirst({
          where: {
            workspaceId: membership.workspaceId,
            email: { equals: user.email, mode: "insensitive" },
            isActive: true,
          },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          include,
        })
      : null);

  const unassignedHandoffs = await prisma.lead.findMany({
    where: {
      workspaceId: membership.workspaceId,
      assignedConsultantId: null,
      automationState: {
        is: {
          status: "HANDOFF_REQUIRED",
        },
      },
    },
    orderBy: [{ updatedAt: "desc" }],
    take: 25,
    include: leadInclude,
  });

  return NextResponse.json({
    consultant: consultant
      ? {
          ...consultant,
          assignedLeads: consultant.assignedLeads.map(enrichLeadForDesk),
        }
      : null,
    unassignedHandoffs: unassignedHandoffs.map(enrichLeadForDesk),
    role: membership.role,
  });
}
