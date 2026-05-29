import { NextRequest, NextResponse } from "next/server";

import {
  buildAgentTransparencyPayload,
  isTransparencyAgentId,
} from "@/lib/agent-transparency";
import {
  getWorkspaceMembershipWithRole,
  requireSuperAdminApiAccess,
} from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) {
    return superAdminResponse;
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(
    user.id!,
    "ADMIN"
  );
  if (!membership) {
    return NextResponse.json(
      {
        error:
          error === "Forbidden" ? "Insufficient permissions" : "No workspace",
      },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  if (!isTransparencyAgentId(agentId)) {
    return NextResponse.json({ error: "Unknown agent" }, { status: 404 });
  }

  try {
    const leadId = req.nextUrl.searchParams.get("leadId");
    const payload = await buildAgentTransparencyPayload({
      workspaceId: membership.workspaceId,
      agentId,
      leadId,
    });

    return NextResponse.json(payload);
  } catch (routeError) {
    const message =
      routeError instanceof Error
        ? routeError.message
        : "Failed to load agent transparency";
    const status =
      message === "Workspace not found"
        ? 404
        : message === "Vapi is not configured for this workspace."
          ? 409
          : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
