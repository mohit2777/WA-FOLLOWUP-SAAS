import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "@/lib/rate-limit";

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function POST(req: NextRequest) {
  try {
    // Rate limit password reset attempts
    const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const rl = checkRateLimit(getRateLimitKey(ip, "reset-pw"), RATE_LIMITS.auth);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      );
    }

    const { token, password } = await req.json();

    if (!token || typeof token !== "string") {
      return NextResponse.json(
        { error: "Reset token is required" },
        { status: 400 }
      );
    }

    if (!password || typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    // S10: Password strength validation
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      return NextResponse.json(
        { error: "Password must contain uppercase, lowercase, and a number" },
        { status: 400 }
      );
    }

    const hashedToken = hashToken(token);
    const hashedPassword = await bcrypt.hash(password, 12);

    // S8 FIX: Atomic validate + consume + update in single transaction
    const result = await prisma.$transaction(async (tx) => {
      const tokenRecord = await tx.passwordResetToken.findUnique({
        where: { token: hashedToken },
      });

      if (!tokenRecord) {
        throw new Error("Invalid or already used reset link");
      }

      if (tokenRecord.expires < new Date()) {
        await tx.passwordResetToken.delete({ where: { id: tokenRecord.id } });
        throw new Error("Reset link has expired. Please request a new one.");
      }

      // Update password + delete token atomically
      await tx.user.update({
        where: { email: tokenRecord.email },
        data: {
          hashedPassword,
          emailVerified: new Date(),
        },
      });

      await tx.passwordResetToken.delete({ where: { id: tokenRecord.id } });

      return { email: tokenRecord.email };
    });

    return NextResponse.json({
      message: "Password reset successfully. You can now sign in.",
    });
  } catch (error: any) {
    if (error.message?.includes("Invalid") || error.message?.includes("expired")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Reset password error:", error);
    return NextResponse.json(
      { error: "Password reset failed. Please try again." },
      { status: 500 }
    );
  }
}
