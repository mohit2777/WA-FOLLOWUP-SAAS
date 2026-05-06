import { NextResponse } from "next/server";

import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { getDeadLetterSummary } from "@/lib/automation/jobs";
import { prisma } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }

  const workspaceId = membership.workspaceId;

  const [deadLetterSummary, leasedCount, recentCompletedCount] =
    await Promise.all([
      getDeadLetterSummary(workspaceId),
      prisma.automationJob.count({
        where: { workspaceId, status: "LEASED" },
      }),
      prisma.automationJob.count({
        where: {
          workspaceId,
          status: "SUCCEEDED",
          updatedAt: {
            gte: new Date(Date.now() - 60 * 60 * 1000), // last hour
          },
        },
      }),
    ]);

  return NextResponse.json({
    status: deadLetterSummary.totalDeadLetters > 0 ? "degraded" : "healthy",
    workspaceId,
    queue: {
      pending: deadLetterSummary.pendingJobCount,
      leased: leasedCount,
      completedLastHour: recentCompletedCount,
      deadLetters: deadLetterSummary.totalDeadLetters,
      deadLettersByType: deadLetterSummary.deadLettersByType,
      oldestPendingAgeMinutes: deadLetterSummary.oldestPendingAgeMinutes,
    },
    recentFailures: deadLetterSummary.recentDeadLetters,
    timestamp: new Date().toISOString(),
  });
}
