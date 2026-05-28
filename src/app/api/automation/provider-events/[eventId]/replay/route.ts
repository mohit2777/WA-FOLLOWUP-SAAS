import { NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import { replayProviderEvent } from "@/lib/automation/recovery";
import {
  automationRecoveryErrorResponse,
  requireAutomationRecoveryAdmin,
} from "@/app/api/automation/recovery/_utils";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await params;
    const { user, membership, response } = await requireAutomationRecoveryAdmin();
    if (response || !user || !membership) {
      return response ?? NextResponse.json({ error: "No workspace" }, { status: 404 });
    }

    const result = await replayProviderEvent({
      workspaceId: membership.workspaceId,
      providerEventId: eventId,
      userId: user.id!,
    });

    await createAuditLog({
      workspaceId: membership.workspaceId,
      userId: user.id!,
      action: "provider_event.replay",
      resource: "provider_event",
      resourceId: eventId,
      details: JSON.stringify(result),
    });

    return NextResponse.json(result);
  } catch (error) {
    return automationRecoveryErrorResponse(error);
  }
}
