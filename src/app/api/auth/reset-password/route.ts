import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import crypto from "crypto";
import { encryptAdminVisiblePassword } from "@/lib/admin-visible-credentials";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "@/lib/rate-limit";
import { isReservedAdminLoginId } from "@/lib/admin-user";
import {
  hashPassword,
  validateLoginId,
  validatePasswordStrength,
} from "@/lib/user-credentials";

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function POST(req: NextRequest) {
  try {
    // Rate limit password reset attempts
    const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const rl = await checkRateLimit(getRateLimitKey(ip, "reset-pw"), RATE_LIMITS.auth);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      );
    }

    const { token, loginId, password } = await req.json();

    if (!token || typeof token !== "string") {
      return NextResponse.json(
        { error: "Reset token is required" },
        { status: 400 }
      );
    }

    const loginIdResult = validateLoginId(String(loginId || ""));
    if (!loginIdResult.valid) {
      return NextResponse.json(
        { error: loginIdResult.error },
        { status: 400 }
      );
    }
    if (isReservedAdminLoginId(loginIdResult.loginId)) {
      return NextResponse.json(
        { error: "That login ID is reserved for the platform admin." },
        { status: 400 }
      );
    }

    const passwordResult = validatePasswordStrength(password);
    if (!passwordResult.valid) {
      return NextResponse.json(
        { error: passwordResult.error },
        { status: 400 }
      );
    }

    const hashedToken = hashToken(token);
    const hashedPassword = await hashPassword(password);
    const adminPasswordCiphertext = encryptAdminVisiblePassword(password);
    const normalizedLoginId = loginIdResult.loginId;

    await prisma.$transaction(async (tx) => {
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

      const targetUser = await tx.user.findUnique({
        where: { email: tokenRecord.email },
        select: { id: true },
      });

      if (!targetUser) {
        throw new Error("This reset link is no longer valid.");
      }

      const existingByLoginId = await tx.user.findUnique({
        where: { loginId: normalizedLoginId },
        select: { id: true },
      });

      if (existingByLoginId && existingByLoginId.id !== targetUser.id) {
        throw new Error("That login ID is already in use.");
      }

      await tx.user.update({
        where: { id: targetUser.id },
        data: {
          loginId: normalizedLoginId,
          hashedPassword,
          adminPasswordCiphertext,
          emailVerified: new Date(),
        },
      });

      await tx.passwordResetToken.delete({ where: { id: tokenRecord.id } });
    });

    return NextResponse.json({
      message: "Sign-in details updated successfully. You can now sign in.",
    });
  } catch (error: any) {
    if (
      error.message?.includes("Invalid") ||
      error.message?.includes("expired") ||
      error.message?.includes("already in use") ||
      error.message?.includes("no longer valid")
    ) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Reset password error:", error);
    return NextResponse.json(
      { error: "Credential reset failed. Please try again." },
      { status: 500 }
    );
  }
}
