import { NextResponse } from "next/server";

import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { prisma } from "@/lib/db";
import { buildBrowserAssistant } from "@/lib/vapi";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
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
