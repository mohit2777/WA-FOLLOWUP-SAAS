import { NextRequest, NextResponse } from "next/server";

import { listAgentTurnTraces } from "@/lib/ai/turn-trace";
import {
  getWorkspaceMembershipWithRole,
  requireSuperAdminApiAccess,
} from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export async function GET(req: NextRequest) {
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

  const rawLimit = Number(req.nextUrl.searchParams.get("limit") || "40");
  const limit = Number.isFinite(rawLimit) ? rawLimit : 40;
  const traces = await listAgentTurnTraces(membership.workspaceId, limit);

  return NextResponse.json({ traces });
}
