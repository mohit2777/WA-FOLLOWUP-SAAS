import { NextResponse } from "next/server";

import { disconnectWorkspaceFromGitHubModels } from "@/lib/github-models-connection";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export async function POST() {
  const user = await getCurrentUser();
  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(
    user.id,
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

  try {
    await disconnectWorkspaceFromGitHubModels(membership.workspaceId);
    return NextResponse.json({
      success: true,
      message: "GitHub connection removed from this workspace.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to remove the GitHub connection.",
      },
      { status: 500 }
    );
  }
}
