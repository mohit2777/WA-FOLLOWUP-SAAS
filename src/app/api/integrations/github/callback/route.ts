import { NextRequest, NextResponse } from "next/server";

import { hasWorkspaceRole } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import {
  encryptGitHubRefreshToken,
  exchangeGitHubModelsCode,
  fetchGitHubViewerLogin,
} from "@/lib/github-models-auth";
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
    const githubModelsUserLogin = await fetchGitHubViewerLogin(token.accessToken);
    const existing = await prisma.aIConfig.findUnique({
      where: { workspaceId: payload.workspaceId },
      select: {
        workspaceId: true,
        provider: true,
        apiKey: true,
        model: true,
        embeddingProvider: true,
        embeddingApiKey: true,
        embeddingModel: true,
      },
    });

    const refreshTokenCiphertext = token.refreshToken
      ? encryptGitHubRefreshToken(token.refreshToken)
      : null;

    await prisma.aIConfig.upsert({
      where: { workspaceId: payload.workspaceId },
      create: {
        workspaceId: payload.workspaceId,
        provider: "GITHUB",
        apiKey: token.accessToken,
        model: "openai/gpt-5-mini",
        embeddingProvider: "GITHUB",
        embeddingApiKey: token.accessToken,
        embeddingModel: "openai/text-embedding-3-small",
        githubModelsAccessToken: token.accessToken,
        githubModelsRefreshTokenCiphertext: refreshTokenCiphertext,
        githubModelsUserLogin,
        githubModelsTokenExpiresAt: token.accessTokenExpiresAt,
        githubModelsRefreshTokenExpiresAt: token.refreshTokenExpiresAt,
      },
      update: {
        ...(existing?.provider === "GITHUB" || !existing?.apiKey
          ? { apiKey: token.accessToken }
          : {}),
        ...(existing?.embeddingProvider === "GITHUB" || !existing?.embeddingApiKey
          ? { embeddingApiKey: token.accessToken }
          : {}),
        githubModelsAccessToken: token.accessToken,
        githubModelsRefreshTokenCiphertext: refreshTokenCiphertext,
        githubModelsUserLogin,
        githubModelsTokenExpiresAt: token.accessTokenExpiresAt,
        githubModelsRefreshTokenExpiresAt: token.refreshTokenExpiresAt,
      },
    });

    return redirectBack(
      request,
      returnTo,
      "connected",
      `Connected GitHub Models as ${githubModelsUserLogin}.`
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
