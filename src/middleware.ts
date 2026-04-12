import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import NextAuth from "next-auth";
import authConfig from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

const publicPaths = [
  "/login",
  "/register",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
  "/api/webhooks",
  "/api/cron",
  "/api/stripe/webhook",
  "/invite",
  "/onboarding",
  "/pricing",
  "/terms",
  "/privacy",
];

export default async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Block registration page (registration is disabled)
  if (pathname === "/register") {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Allow public paths and static files
  if (
    publicPaths.some((p) => pathname.startsWith(p)) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/auth") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const session = await auth();

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Protect super admin routes
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    const isSuperAdmin = (session.user as any)?.isSuperAdmin;
    if (!isSuperAdmin) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
