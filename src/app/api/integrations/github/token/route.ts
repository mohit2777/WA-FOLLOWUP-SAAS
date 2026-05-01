import { NextRequest, NextResponse } from "next/server";

import { connectWorkspaceToGitHubModels } from "@/lib/github-models-connection";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

function trimOrNull(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function POST(request: NextRequest) {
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

  const body = await request.json().catch(() => ({}));
  const token = trimOrNull(body?.token);
  if (!token) {
    return NextResponse.json(
      { error: "GitHub token is required." },
      { status: 400 }
    );
  }

  try {
    const connected = await connectWorkspaceToGitHubModels({
      workspaceId: membership.workspaceId,
      accessToken: token,
      clearRefreshState: true,
    });

    return NextResponse.json({
      status: "connected",
      githubModelsUserLogin: connected.githubModelsUserLogin,
      message: `Saved GitHub token for ${connected.githubModelsUserLogin}.`,
    });
  } catch (routeError) {
    return NextResponse.json(
      {
        error:
          routeError instanceof Error
            ? routeError.message
            : "GitHub token could not be verified.",
      },
      { status: 400 }
    );
  }
}
