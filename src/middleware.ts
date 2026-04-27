import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import NextAuth from "next-auth";
import authConfig from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

const exactPublicPaths = new Set([
  "/",
  "/login",
  "/admin",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/terms",
  "/privacy",
]);
const publicPrefixes = ["/invite", "/api/webhooks", "/api/cron"];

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
      "max-age=31536000; includeSubDomains; preload"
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

  // Allow public paths and static files
  if (
    exactPublicPaths.has(pathname) ||
    publicPrefixes.some((prefix) => pathname.startsWith(prefix)) ||
    (isDev && pathname.startsWith("/api/test")) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/auth") ||
    pathname.includes(".")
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
