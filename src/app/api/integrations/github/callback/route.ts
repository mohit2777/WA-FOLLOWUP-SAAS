import { NextRequest, NextResponse } from "next/server";

import { hasWorkspaceRole } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import {
  isGitHubModelsWebFlowConfigured,
  exchangeGitHubModelsCode,
} from "@/lib/github-models-auth";
import { connectWorkspaceToGitHubModels } from "@/lib/github-models-connection";
import { getCurrentUser } from "@/lib/session";

const CONNECT_COOKIE_NAME = "github_models_connect";

type ConnectCookiePayload = {
  state: string;
  userId: string;
  workspaceId: string;
  returnTo: string;
  createdAt: number;
};

function sanitizeReturnTo(value: string | null | undefined) {
  if (!value || !value.startsWith("/")) {
    return "/dashboard/settings?tab=ai";
  }

  return value;
}

function parseConnectCookie(
  request: NextRequest
): ConnectCookiePayload | null {
  const rawValue = request.cookies.get(CONNECT_COOKIE_NAME)?.value;
  if (!rawValue) {
    return null;
  }

  try {
    return JSON.parse(
      Buffer.from(rawValue, "base64url").toString("utf8")
    ) as ConnectCookiePayload;
  } catch {
    return null;
  }
}

function buildReturnUrl(
  request: NextRequest,
  returnTo: string,
  status: "connected" | "error",
  message?: string
) {
  const url = new URL(returnTo, request.nextUrl.origin);
  url.searchParams.set("tab", "ai");
  url.searchParams.set("github", status);
  if (message) {
    url.searchParams.set("github_message", message);
  }
  return url;
}

function redirectBack(
  request: NextRequest,
  returnTo: string,
  status: "connected" | "error",
  message?: string
) {
  const response = NextResponse.redirect(
    buildReturnUrl(request, returnTo, status, message)
  );
  response.cookies.set({
    name: CONNECT_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const payload = parseConnectCookie(request);
  const returnTo = sanitizeReturnTo(payload?.returnTo);
  const currentUser = await getCurrentUser();

  if (!payload || !currentUser?.id || currentUser.id !== payload.userId) {
    return redirectBack(
      request,
      returnTo,
      "error",
      "GitHub connection session was lost. Start the connect flow again from Settings."
    );
  }

  if (Date.now() - payload.createdAt > 10 * 60 * 1000) {
    return redirectBack(
      request,
      returnTo,
      "error",
      "GitHub connection expired before it completed. Start the connect flow again."
    );
  }

  const state = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  const error = request.nextUrl.searchParams.get("error");
  const errorDescription =
    request.nextUrl.searchParams.get("error_description");

  if (error) {
    return redirectBack(
      request,
      returnTo,
      "error",
      errorDescription || error || "GitHub authorization was cancelled."
    );
  }

  if (!state || state !== payload.state || !code) {
    return redirectBack(
      request,
      returnTo,
      "error",
      "GitHub authorization callback was incomplete or invalid."
    );
  }

  if (!isGitHubModelsWebFlowConfigured()) {
    return redirectBack(
      request,
      returnTo,
      "error",
      "Legacy GitHub callback login is not configured on this deployment. Use device login or token import instead."
    );
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: payload.workspaceId,
        userId: currentUser.id,
      },
    },
    select: {
      role: true,
    },
  });

  if (!membership || !hasWorkspaceRole(membership.role, "ADMIN")) {
    return redirectBack(
      request,
      returnTo,
      "error",
      "You no longer have admin access to that workspace."
    );
  }

  try {
    const token = await exchangeGitHubModelsCode(code);
    const connected = await connectWorkspaceToGitHubModels({
      workspaceId: payload.workspaceId,
      accessToken: token.accessToken,
      accessTokenExpiresAt: token.accessTokenExpiresAt,
      refreshToken: token.refreshToken,
      refreshTokenExpiresAt: token.refreshTokenExpiresAt,
    });

    return redirectBack(
      request,
      returnTo,
      "connected",
      `Connected GitHub Models as ${connected.githubModelsUserLogin}.`
    );
  } catch (callbackError) {
    return redirectBack(
      request,
      returnTo,
      "error",
      callbackError instanceof Error
        ? callbackError.message
        : "GitHub authorization could not be completed."
    );
  }
}
