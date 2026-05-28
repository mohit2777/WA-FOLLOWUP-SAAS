import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { triggerAICall } from "@/lib/services/vapi-calls";

export async function handleAICallingCallPost(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(
    user.id!,
    "ADMIN"
  );
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const { leadId, force } = await req.json();
  if (!leadId) {
    return NextResponse.json({ error: "leadId is required" }, { status: 400 });
  }

  const lead = await prisma.lead.findFirst({
    where: {
      id: leadId,
      workspaceId: membership.workspaceId,
    },
  });

  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  try {
    const call = await triggerAICall({
      workspaceId: membership.workspaceId,
      leadId,
      force: force === true,
    });
    const providerCallId =
      call.leadFlow.providerCallId ||
      (typeof call.call_id === "string" ? call.call_id : call.id);

    return NextResponse.json({
      success: true,
      provider: call.leadFlow.provider,
      callId: providerCallId,
      callLogId: call.leadFlow.callLogId,
      assistantId: call.leadFlow.assistantId,
      phoneNumberId: call.leadFlow.phoneNumberId,
      status: call.leadFlow.status,
      call,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to initiate call",
      },
      { status: 500 }
    );
  }
}
