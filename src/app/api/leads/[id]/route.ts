import { NextRequest, NextResponse } from "next/server";

import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import {
  assignConsultantToLead,
  unassignConsultantFromLead,
} from "@/lib/consultants";
import { prisma } from "@/lib/db";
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
      bookings: { orderBy: { startTime: "desc" } },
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
    },
  });

  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  return NextResponse.json(lead);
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
    } else {
      await unassignConsultantFromLead({
        workspaceId: membership.workspaceId,
        leadId: id,
        assignedByUserId: user.id!,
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
