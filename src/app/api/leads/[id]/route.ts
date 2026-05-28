import { NextRequest, NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import {
  assignConsultantToLead,
  unassignConsultantFromLead,
} from "@/lib/consultants";
import { prisma } from "@/lib/db";
import { getLeadMemoryDashboardView } from "@/lib/lead-memory-dashboard-view";
import { evaluateAndApplyLeadRouting } from "@/lib/services/lead-routing";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const lead = await prisma.lead.findFirst({
    where: { id, workspaceId: membership.workspaceId },
    include: {
      conversations: {
        include: {
          messages: { orderBy: { createdAt: "asc" } },
        },
        orderBy: { updatedAt: "desc" },
      },
      bookings: {
        orderBy: { startTime: "desc" },
        include: {
          consultant: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              title: true,
            },
          },
        },
      },
      callLogs: { orderBy: { createdAt: "desc" } },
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
      sequenceEnrollments: {
        include: { sequence: { select: { id: true, name: true } } },
        orderBy: { startedAt: "desc" },
      },
      timelineEvents: {
        where: {
          OR: [
            { source: "CONSULTANT_ASSIGNMENT" },
            { source: "CONSULTANT_HANDOFF" },
            { type: "HANDOFF_CHANGED" },
          ],
        },
        orderBy: { occurredAt: "desc" },
        take: 12,
      },
    },
  });

  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  const memoryView = await getLeadMemoryDashboardView({
    workspaceId: membership.workspaceId,
    leadId: lead.id,
    conversationId: lead.conversations[0]?.id || null,
  }).catch(() => null);

  return NextResponse.json({ ...lead, memoryView });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  // Verify lead belongs to the user's workspace
  const existing = await prisma.lead.findFirst({
    where: { id, workspaceId: membership.workspaceId },
  });
  if (!existing) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const body = await req.json();
  const allowedFields = ["name", "email", "company", "status", "tags", "score"];
  const updateData: any = {};

  for (const field of allowedFields) {
    if (body[field] !== undefined) updateData[field] = body[field];
  }

  const lead = Object.keys(updateData).length
    ? await prisma.lead.update({
        where: { id },
        data: updateData,
      })
    : existing;

  const assignedConsultantId =
    typeof body.assignedConsultantId === "string"
      ? body.assignedConsultantId.trim()
      : undefined;

  if (assignedConsultantId !== undefined) {
    if (assignedConsultantId) {
      await assignConsultantToLead({
        workspaceId: membership.workspaceId,
        leadId: id,
        consultantId: assignedConsultantId,
        force: true,
        assignedByUserId: user.id!,
        reason: "manual_lead_update",
      });
      await createAuditLog({
        workspaceId: membership.workspaceId,
        userId: user.id!,
        action: "consultant.assign",
        resource: "lead",
        resourceId: id,
        details: JSON.stringify({ consultantId: assignedConsultantId }),
      });
    } else {
      await unassignConsultantFromLead({
        workspaceId: membership.workspaceId,
        leadId: id,
        assignedByUserId: user.id!,
      });
      await createAuditLog({
        workspaceId: membership.workspaceId,
        userId: user.id!,
        action: "consultant.unassign",
        resource: "lead",
        resourceId: id,
        details: JSON.stringify({ previousConsultantId: existing.assignedConsultantId }),
      });
    }
  }

  if (updateData.status && updateData.status !== existing.status) {
    await recordLeadTimelineEvent({
      workspaceId: membership.workspaceId,
      leadId: id,
      type: "LEAD_STATUS_UPDATED",
      source: "DASHBOARD",
      summary: `Lead status changed from ${existing.status.toLowerCase()} to ${String(updateData.status).toLowerCase()}.`,
      details: {
        previousStatus: existing.status,
        nextStatus: updateData.status,
        userId: user.id,
      },
    });

    await evaluateAndApplyLeadRouting({
      workspaceId: membership.workspaceId,
      leadId: id,
      trigger:
        updateData.status === "QUALIFIED"
          ? "CONSULTANT_MARKED_QUALIFIED"
          : "MANUAL_STATUS_CHANGE",
      reason: "dashboard_status_update",
      assignedByUserId: user.id!,
    }).catch(() => null);
  } else if (assignedConsultantId !== undefined) {
    await refreshLeadMemory({
      workspaceId: membership.workspaceId,
      leadId: id,
      mode: "light",
    }).catch(() => null);
  }

  const updatedLead = await prisma.lead.findFirst({
    where: { id, workspaceId: membership.workspaceId },
    include: {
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

  return NextResponse.json(updatedLead || lead);
}
