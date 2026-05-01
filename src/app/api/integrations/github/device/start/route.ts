import { NextResponse } from "next/server";

import { startGitHubModelsDeviceFlow, isGitHubModelsDeviceFlowConfigured } from "@/lib/github-models-auth";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

const DEVICE_COOKIE_NAME = "github_models_device_flow";

type DeviceCookiePayload = {
  userId: string;
  workspaceId: string;
  deviceCode: string;
  interval: number;
  expiresAt: number;
  createdAt: number;
};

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

  if (!isGitHubModelsDeviceFlowConfigured()) {
    return NextResponse.json(
      {
        error:
          "GitHub device login is not configured on this deployment. Add GITHUB_APP_CLIENT_ID first, or connect with a token instead.",
      },
      { status: 400 }
    );
  }

  try {
    const session = await startGitHubModelsDeviceFlow();
    const payload: DeviceCookiePayload = {
      userId: user.id,
      workspaceId: membership.workspaceId,
      deviceCode: session.deviceCode,
      interval: session.interval,
      expiresAt: Date.now() + session.expiresIn * 1000,
      createdAt: Date.now(),
    };

    const response = NextResponse.json({
      verificationUri: session.verificationUri,
      userCode: session.userCode,
      intervalSeconds: session.interval,
      expiresAt: new Date(payload.expiresAt).toISOString(),
    });
    response.cookies.set({
      name: DEVICE_COOKIE_NAME,
      value: Buffer.from(JSON.stringify(payload)).toString("base64url"),
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: Math.max(60, Math.ceil(session.expiresIn)),
    });
    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "GitHub device login could not be started.",
      },
      { status: 500 }
    );
  }
}
