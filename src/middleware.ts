import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import NextAuth from "next-auth";
import authConfig from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

const exactPublicPaths = new Set([
  "/",
  "/admin",
  "/verify-email",
  "/terms",
  "/privacy",
]);
const publicPrefixes = [
  "/invite",
  "/api/webhooks",
  "/api/cron",
  "/api/inngest",
  "/api/invite",
  "/api/ai-calling/tools",
  "/api/vapi/tools",
  "/api/assets/public",
  "/api/conversations/media",
];
const PUBLIC_STATIC_FILE_PATTERN =
  /\.(?:ico|png|jpg|jpeg|webp|gif|svg|css|js|mjs|map|txt|xml|json|woff|woff2|ttf)$/i;

function isPublicStaticFilePath(pathname: string) {
  return !pathname.startsWith("/api/") && PUBLIC_STATIC_FILE_PATTERN.test(pathname);
}

function getCanonicalOrigin() {
  const configuredOrigin = process.env.APP_URL || process.env.NEXTAUTH_URL;
  if (!configuredOrigin) return null;

  try {
    return new URL(configuredOrigin);
  } catch {
    return null;
  }
}

function isVercelAppHost(host: string) {
  return host.toLowerCase().endsWith(".vercel.app");
}

function applySecurityHeaders(response: NextResponse, isDev: boolean) {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), browsing-topics=()"
  );
  response.headers.set(
    "Content-Security-Policy",
    "base-uri 'self'; frame-ancestors 'none'; form-action 'self'; object-src 'none'"
  );

  if (!isDev) {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload"
    );
  }

  return response;
}

function continueRequest(request: NextRequest, isDev: boolean) {
  const headers = new Headers(request.headers);
  headers.set("x-pathname", request.nextUrl.pathname);

  return applySecurityHeaders(
    NextResponse.next({
      request: {
        headers,
      },
    }),
    isDev
  );
}

export default async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isDev = process.env.NODE_ENV !== "production";
  const canonicalOrigin = getCanonicalOrigin();

  if (!isDev && canonicalOrigin && !pathname.startsWith("/api")) {
    const currentHost =
      request.headers.get("x-forwarded-host") ||
      request.headers.get("host") ||
      request.nextUrl.host;
    const normalizedCurrentHost = currentHost?.toLowerCase() || "";
    const normalizedCanonicalHost = canonicalOrigin.host.toLowerCase();
    const shouldRedirectToCanonicalHost =
      Boolean(normalizedCurrentHost) &&
      isVercelAppHost(normalizedCurrentHost) &&
      normalizedCurrentHost !== normalizedCanonicalHost;

    if (shouldRedirectToCanonicalHost) {
      const redirectUrl = new URL(request.url);
      redirectUrl.protocol = canonicalOrigin.protocol;
      redirectUrl.host = canonicalOrigin.host;
      return applySecurityHeaders(NextResponse.redirect(redirectUrl, 308), isDev);
    }
  }

  // Allow public paths and static files
  if (
    exactPublicPaths.has(pathname) ||
    publicPrefixes.some((prefix) => pathname.startsWith(prefix)) ||
    (isDev && pathname.startsWith("/api/test")) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/auth") ||
    isPublicStaticFilePath(pathname)
  ) {
    return continueRequest(request, isDev);
  }

  const session = await auth();
  const callbackUrl = `${pathname}${request.nextUrl.search}`;
  const isAdminRequest =
    pathname.startsWith("/admin") || pathname.startsWith("/api/admin");

  if (!session) {
    const loginUrl = new URL(isAdminRequest ? "/admin" : "/", request.url);
    loginUrl.searchParams.set("callbackUrl", callbackUrl);
    return applySecurityHeaders(NextResponse.redirect(loginUrl), isDev);
  }

  // Protect super admin routes
  if (isAdminRequest) {
    const isSuperAdmin = (session.user as any)?.isSuperAdmin;
    if (!isSuperAdmin) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL("/dashboard", request.url)),
        isDev
      );
    }
  }

  return continueRequest(request, isDev);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
