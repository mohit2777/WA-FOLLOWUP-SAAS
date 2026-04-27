import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createEmailVerificationToken } from "@/lib/tokens";
import { sendResendVerificationEmail } from "@/lib/email";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const rl = await checkRateLimit(getRateLimitKey(ip, "verify-email"), RATE_LIMITS.auth);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      );
    }

    const { email } = await req.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      select: { id: true, email: true, name: true, emailVerified: true },
    });

    // Always return success to prevent enumeration
    const successResponse = NextResponse.json({
      message: "If an unverified account exists, a new verification link has been sent.",
    });

    if (!user || user.emailVerified) {
      return successResponse;
    }

    const token = await createEmailVerificationToken(user.email);
    await sendResendVerificationEmail({
      to: user.email,
      name: user.name || "there",
      token,
    });

    return successResponse;
  } catch (error) {
    console.error("Resend verification error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
