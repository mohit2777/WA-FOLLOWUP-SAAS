import { NextResponse } from "next/server";

import { getReliabilityControlRoom } from "@/lib/automation/recovery";
import {
  automationRecoveryErrorResponse,
  requireAutomationRecoveryAdmin,
} from "./_utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { membership, response } = await requireAutomationRecoveryAdmin();
    if (response || !membership) {
      return response ?? NextResponse.json({ error: "No workspace" }, { status: 404 });
    }

    const recovery = await getReliabilityControlRoom(membership.workspaceId);
    return NextResponse.json({ recovery });
  } catch (error) {
    return automationRecoveryErrorResponse(error);
  }
}
