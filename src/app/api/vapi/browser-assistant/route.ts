import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { buildBrowserAssistant } from "@/lib/vapi";
import {
  getWorkspaceMembershipWithRole,
  requireSuperAdminApiAccess,
} from "@/lib/permissions";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) {
    return superAdminResponse;
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: membership.workspaceId },
    include: { vapiConfig: true },
  });

  if (!workspace?.vapiConfig?.isActive) {
    return NextResponse.json(
      { error: "Active Vapi configuration not found." },
      { status: 400 }
    );
  }

  if (!workspace.vapiConfig.publicKey) {
    return NextResponse.json(
      { error: "Vapi public key is required for the browser test." },
      { status: 400 }
    );
  }

  return NextResponse.json({
    publicKey: workspace.vapiConfig.publicKey,
    assistant: buildBrowserAssistant(workspace.vapiConfig, workspace.name),
  });
}
