import { NextRequest, NextResponse } from "next/server";

import { connectWorkspaceToGitHubModels } from "@/lib/github-models-connection";
import { pollGitHubModelsDeviceFlow } from "@/lib/github-models-auth";
import { hasWorkspaceRole } from "@/lib/permissions";
import { prisma } from "@/lib/db";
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

function parseCookie(request: NextRequest) {
  const rawValue = request.cookies.get(DEVICE_COOKIE_NAME)?.value;
  if (!rawValue) {
    return null;
  }

  try {
    return JSON.parse(
      Buffer.from(rawValue, "base64url").toString("utf8")
    ) as DeviceCookiePayload;
  } catch {
    return null;
  }
}

function clearDeviceCookie(response: NextResponse) {
  response.cookies.set({
    name: DEVICE_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

function writeDeviceCookie(
  response: NextResponse,
  payload: DeviceCookiePayload
) {
  response.cookies.set({
    name: DEVICE_COOKIE_NAME,
    value: Buffer.from(JSON.stringify(payload)).toString("base64url"),
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(
      60,
      Math.ceil(Math.max(0, payload.expiresAt - Date.now()) / 1000)
    ),
  });
  return response;
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = parseCookie(request);
  if (!payload || payload.userId !== user.id) {
    return clearDeviceCookie(
      NextResponse.json(
        {
          error:
            "GitHub device login session was lost. Start the login again from Settings.",
        },
        { status: 400 }
      )
    );
  }

  if (payload.expiresAt <= Date.now()) {
    return clearDeviceCookie(
      NextResponse.json(
        {
          error:
            "GitHub device login expired before it completed. Start it again from Settings.",
        },
        { status: 400 }
      )
    );
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: payload.workspaceId,
        userId: user.id,
      },
    },
    select: {
      role: true,
    },
  });

  if (!membership || !hasWorkspaceRole(membership.role, "ADMIN")) {
    return clearDeviceCookie(
      NextResponse.json(
        {
          error: "You no longer have admin access to that workspace.",
        },
        { status: 403 }
      )
    );
  }

  const result = await pollGitHubModelsDeviceFlow(
    payload.deviceCode,
    payload.interval
  );

  if (result.status === "pending") {
    const response = NextResponse.json({
      status: "pending",
      message: result.message,
      retryAfterSeconds: result.interval,
      expiresAt: new Date(payload.expiresAt).toISOString(),
    });
    return writeDeviceCookie(response, {
      ...payload,
      interval: result.interval,
    });
  }

  if (result.status === "error") {
    return clearDeviceCookie(
      NextResponse.json(
        {
          error: result.message,
          code: result.error,
        },
        { status: 400 }
      )
    );
  }

  try {
    const connected = await connectWorkspaceToGitHubModels({
      workspaceId: payload.workspaceId,
      accessToken: result.accessToken,
      accessTokenExpiresAt: result.accessTokenExpiresAt,
      refreshToken: result.refreshToken,
      refreshTokenExpiresAt: result.refreshTokenExpiresAt,
    });

    return clearDeviceCookie(
      NextResponse.json({
        status: "connected",
        githubModelsUserLogin: connected.githubModelsUserLogin,
        message: `Connected GitHub Models as ${connected.githubModelsUserLogin}.`,
      })
    );
  } catch (error) {
    return clearDeviceCookie(
      NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "GitHub authorization completed, but the token could not be saved for this workspace.",
        },
        { status: 400 }
      )
    );
  }
}
