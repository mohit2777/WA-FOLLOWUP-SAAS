import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

/**
 * GET /api/conversations/[id] — Get full conversation thread with messages
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const conversation = await prisma.conversation.findFirst({
    where: {
      id: params.id,
      workspaceId: membership.workspaceId,
    },
    include: {
      lead: {
        select: {
          id: true,
          name: true,
          whatsappName: true,
          whatsappPhone: true,
          email: true,
          company: true,
          status: true,
          score: true,
          tags: true,
        },
      },
      messages: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  // Also fetch call logs for this lead
  const callLogs = await prisma.callLog.findMany({
    where: { leadId: conversation.leadId },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      status: true,
      duration: true,
      summary: true,
      outcome: true,
      createdAt: true,
      endedAt: true,
    },
  });

  return NextResponse.json({ conversation, callLogs });
}
