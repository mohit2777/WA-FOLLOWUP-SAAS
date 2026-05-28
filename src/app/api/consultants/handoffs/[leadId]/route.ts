import { NextRequest, NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import {
  claimConsultantHandoff,
  ConsultantOperationError,
  getConsultantForWorkspaceUser,
  resolveConsultantHandoff,
} from "@/lib/consultants";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ leadId: string }> }
) {
  const { leadId } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }

  const consultant = await getConsultantForWorkspaceUser({
    workspaceId: membership.workspaceId,
    userId: user.id!,
    userEmail: user.email,
  });
  if (!consultant) {
    return NextResponse.json(
      { error: "No active consultant profile is linked to this user." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const action = readAction(body.action);
    const result =
      action === "resolve"
        ? await resolveConsultantHandoff({
            workspaceId: membership.workspaceId,
            leadId,
            consultantId: consultant.id,
            userId: user.id!,
            resolutionNote: readOptionalString(body.resolutionNote),
          })
        : await claimConsultantHandoff({
            workspaceId: membership.workspaceId,
            leadId,
            consultantId: consultant.id,
            userId: user.id!,
            action,
          });

    await createAuditLog({
      workspaceId: membership.workspaceId,
      userId: user.id!,
      action:
        action === "resolve"
          ? "consultant.handoff_resolve"
          : "consultant.handoff_claim",
      resource: "lead",
      resourceId: leadId,
      details: JSON.stringify({
        consultantId: consultant.id,
        action,
      }),
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ConsultantOperationError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    throw error;
  }
}

function readAction(value: unknown): "claim" | "accept" | "resolve" {
  if (value === "accept" || value === "resolve") return value;
  return "claim";
}

function readOptionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
