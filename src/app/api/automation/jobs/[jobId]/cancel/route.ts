import { NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import { cancelAutomationJob } from "@/lib/automation/recovery";
import {
  automationRecoveryErrorResponse,
  requireAutomationRecoveryAdmin,
} from "@/app/api/automation/recovery/_utils";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
    const { user, membership, response } = await requireAutomationRecoveryAdmin();
    if (response || !user || !membership) {
      return response ?? NextResponse.json({ error: "No workspace" }, { status: 404 });
    }

    const body = await readRequestJson(req);
    const result = await cancelAutomationJob({
      workspaceId: membership.workspaceId,
      jobId,
      userId: user.id!,
      reason: typeof body?.reason === "string" ? body.reason : null,
    });

    await createAuditLog({
      workspaceId: membership.workspaceId,
      userId: user.id!,
      action: "automation.job_cancel",
      resource: "automation_job",
      resourceId: jobId,
      details: JSON.stringify({
        status: result.status,
        job: result.job,
        reason: typeof body?.reason === "string" ? body.reason : null,
      }),
    });

    return NextResponse.json(result);
  } catch (error) {
    return automationRecoveryErrorResponse(error);
  }
}

async function readRequestJson(req: Request) {
  try {
    return (await req.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}
