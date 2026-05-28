import { NextRequest, NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import {
  formatMemoryError,
  MEMORY_REBUILD_FAILED_SOURCE,
  MEMORY_REBUILD_SOURCE,
  normalizeLeadMemoryRefreshMode,
  truncateMemoryEventText,
} from "@/lib/lead-memory-health";
import { getLeadMemoryDashboardView } from "@/lib/lead-memory-dashboard-view";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }

  const workspaceId = membership.workspaceId;
  const body = await readRequestJson(req);
  const mode = normalizeLeadMemoryRefreshMode(body?.mode);

  const lead = await prisma.lead.findFirst({
    where: { id, workspaceId },
    select: {
      id: true,
      conversations: {
        orderBy: { updatedAt: "desc" },
        take: 1,
        select: { id: true },
      },
    },
  });

  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  try {
    const memoryRecord = await refreshLeadMemory({
      workspaceId,
      leadId: lead.id,
      mode,
      recordFailureTimeline: false,
    });

    if (!memoryRecord) {
      throw new Error(
        "Lead memory rebuild did not write a memory record. Check database migrations and LeadMemory availability."
      );
    }

    await recordLeadTimelineEvent({
      workspaceId,
      leadId: lead.id,
      type: "NOTE_ADDED",
      source: MEMORY_REBUILD_SOURCE,
      summary: `Lead memory rebuilt in ${mode} mode by a workspace member.`,
      conversationId: lead.conversations[0]?.id || null,
      details: {
        mode,
        userId: user.id,
        memoryId: memoryRecord.id,
      },
    }).catch(() => {});

    createAuditLog({
      workspaceId,
      userId: user.id!,
      action: "lead.memory_rebuild",
      resource: "lead",
      resourceId: lead.id,
      details: JSON.stringify({
        mode,
        status: "succeeded",
        memoryId: memoryRecord.id,
      }),
    }).catch(() => {});

    const memoryView = await getLeadMemoryDashboardView({
      workspaceId,
      leadId: lead.id,
      conversationId: lead.conversations[0]?.id || null,
    }).catch(() => null);

    return NextResponse.json({
      status: "rebuilt",
      mode,
      memoryView,
    });
  } catch (error) {
    const message = truncateMemoryEventText(formatMemoryError(error), 220);

    await recordLeadTimelineEvent({
      workspaceId,
      leadId: lead.id,
      type: "NOTE_ADDED",
      source: MEMORY_REBUILD_FAILED_SOURCE,
      summary: `Lead memory rebuild failed in ${mode} mode: ${message}.`,
      conversationId: lead.conversations[0]?.id || null,
      details: {
        mode,
        userId: user.id,
        error: message,
      },
    }).catch(() => {});

    createAuditLog({
      workspaceId,
      userId: user.id!,
      action: "lead.memory_rebuild",
      resource: "lead",
      resourceId: lead.id,
      details: JSON.stringify({
        mode,
        status: "failed",
        error: message,
      }),
    }).catch(() => {});

    const memoryView = await getLeadMemoryDashboardView({
      workspaceId,
      leadId: lead.id,
      conversationId: lead.conversations[0]?.id || null,
    }).catch(() => null);

    return NextResponse.json(
      {
        error: message || "Lead memory rebuild failed",
        mode,
        memoryView,
      },
      { status: 500 }
    );
  }
}

async function readRequestJson(req: NextRequest) {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
