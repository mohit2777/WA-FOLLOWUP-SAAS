import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { triggerAICall } from "@/lib/services/pipeline";

// POST /api/retell/calls — trigger an AI call to a lead
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const { leadId } = await req.json();
  if (!leadId) {
    return NextResponse.json({ error: "leadId is required" }, { status: 400 });
  }

  // Verify lead belongs to workspace
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, workspaceId: membership.workspaceId },
  });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  try {
    const call = await triggerAICall({
      workspaceId: membership.workspaceId,
      leadId,
    });
    return NextResponse.json({ success: true, callId: call.call_id });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to initiate call" },
      { status: 500 }
    );
  }
}
