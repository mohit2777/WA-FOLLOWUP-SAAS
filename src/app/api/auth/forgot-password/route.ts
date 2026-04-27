import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createPasswordResetToken } from "@/lib/tokens";
import { sendPasswordResetEmail } from "@/lib/email";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    // Rate limit password reset requests
    const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const rl = await checkRateLimit(getRateLimitKey(ip, "forgot-pw"), RATE_LIMITS.auth);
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

    // Always return success to prevent email enumeration attacks
    const successResponse = NextResponse.json({
      message: "If an account with that email exists, we've sent a one-time credential recovery link.",
    });

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      select: { id: true, email: true, hashedPassword: true, isSuperAdmin: true },
    });

    // Only allow self-serve recovery for client credential users with deliverable emails.
    if (
      !user ||
      !user.hashedPassword ||
      user.isSuperAdmin ||
      user.email.endsWith(".client.local")
    ) {
      return successResponse;
    }

    const token = await createPasswordResetToken(user.email);
    await sendPasswordResetEmail({ to: user.email, token });

    return successResponse;
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
