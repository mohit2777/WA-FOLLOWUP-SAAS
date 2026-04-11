import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { executeSequenceNode } from "@/lib/services/pipeline";

/**
 * Cron endpoint to process scheduled sequence nodes (WAIT delays).
 * 
 * Call this on a schedule (e.g. every minute via Supabase pg_cron,
 * Vercel cron, or an external cron service).
 *
 * GET /api/cron/sequences?key=CRON_SECRET
 */
export async function GET(req: NextRequest) {
  // Verify cron secret to prevent unauthorized access
  const key = req.nextUrl.searchParams.get("key");
  if (key !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Find all active enrollments with a scheduled node that's due
    const now = new Date();

    const enrollments = await prisma.sequenceEnrollment.findMany({
      where: {
        status: "ACTIVE",
        metadata: { not: Prisma.DbNull },
      },
      include: {
        lead: { select: { workspaceId: true } },
      },
    });

    let processed = 0;

    for (const enrollment of enrollments) {
      const meta = enrollment.metadata as any;
      if (!meta?.scheduledNodeId || !meta?.executeAt) continue;

      const executeAt = new Date(meta.executeAt);
      if (executeAt > now) continue;

      // Clear the scheduled metadata before executing
      await prisma.sequenceEnrollment.update({
        where: { id: enrollment.id },
        data: {
          metadata: {
            ...(meta || {}),
            scheduledNodeId: null,
            executeAt: null,
          },
        },
      });

      // Execute the next node (non-blocking)
      executeSequenceNode({
        workspaceId: enrollment.lead.workspaceId,
        enrollmentId: enrollment.id,
        nodeId: meta.scheduledNodeId,
      }).catch((e) =>
        console.error(`Sequence node execution error for enrollment ${enrollment.id}:`, e)
      );

      processed++;
    }

    return NextResponse.json({ processed, total: enrollments.length });
  } catch (error) {
    console.error("Cron sequence processing error:", error);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
