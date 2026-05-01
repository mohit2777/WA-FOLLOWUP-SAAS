import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

import {
  buildGitHubModelsAuthorizeUrl,
  isGitHubModelsWebFlowConfigured,
} from "@/lib/github-models-auth";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

const CONNECT_COOKIE_NAME = "github_models_connect";

type ConnectCookiePayload = {
  state: string;
  userId: string;
  workspaceId: string;
  returnTo: string;
  createdAt: number;
};

function buildReturnUrl(request: NextRequest, returnTo: string, status: string, message?: string) {
  const url = new URL(returnTo, request.nextUrl.origin);
  url.searchParams.set("tab", "ai");
  url.searchParams.set("github", status);
  if (message) {
    url.searchParams.set("github_message", message);
  }
  return url;
}

function sanitizeReturnTo(value: string | null) {
  if (!value || !value.startsWith("/")) {
    return "/dashboard/settings?tab=ai";
  }

  return value;
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user?.id) {
    return NextResponse.redirect(new URL("/", request.nextUrl.origin));
  }

  const { membership } = await getWorkspaceMembershipWithRole(user.id, "ADMIN");
  if (!membership) {
    return NextResponse.redirect(new URL("/dashboard", request.nextUrl.origin));
  }

  const returnTo = sanitizeReturnTo(request.nextUrl.searchParams.get("returnTo"));

  if (!isGitHubModelsWebFlowConfigured()) {
    return NextResponse.redirect(
      buildReturnUrl(
        request,
        returnTo,
        "error",
        "GitHub App credentials are not configured on this deployment."
      )
    );
  }

  const payload: ConnectCookiePayload = {
    state: crypto.randomBytes(24).toString("hex"),
    userId: user.id,
    workspaceId: membership.workspaceId,
    returnTo,
    createdAt: Date.now(),
  };

  const response = NextResponse.redirect(
    buildGitHubModelsAuthorizeUrl(payload.state)
  );
  response.cookies.set({
    name: CONNECT_COOKIE_NAME,
    value: Buffer.from(JSON.stringify(payload)).toString("base64url"),
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });

  return response;
}
