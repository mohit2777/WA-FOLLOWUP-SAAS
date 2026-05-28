import { NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import { retryAutomationJob } from "@/lib/automation/recovery";
import {
  automationRecoveryErrorResponse,
  requireAutomationRecoveryAdmin,
} from "@/app/api/automation/recovery/_utils";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
    const { user, membership, response } = await requireAutomationRecoveryAdmin();
    if (response || !user || !membership) {
      return response ?? NextResponse.json({ error: "No workspace" }, { status: 404 });
    }

    const result = await retryAutomationJob({
      workspaceId: membership.workspaceId,
      jobId,
      userId: user.id!,
      source: "dashboard_job_retry",
    });

    await createAuditLog({
      workspaceId: membership.workspaceId,
      userId: user.id!,
      action: "automation.job_retry",
      resource: "automation_job",
      resourceId: jobId,
      details: JSON.stringify({
        status: result.status,
        job: result.job,
        dispatch: result.dispatch,
      }),
    });

    return NextResponse.json(result);
  } catch (error) {
    return automationRecoveryErrorResponse(error);
  }
}
