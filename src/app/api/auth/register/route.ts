import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { generateSlug } from "@/lib/utils";
import { createEmailVerificationToken } from "@/lib/tokens";
import { sendVerificationEmail } from "@/lib/email";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "@/lib/rate-limit";
import { createTrialSubscription } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  try {
    // Rate limit registration
    const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const rl = checkRateLimit(getRateLimitKey(ip, "register"), RATE_LIMITS.auth);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
      );
    }

    const { name, email, password, workspaceName } = await req.json();

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: "Name, email, and password are required" },
        { status: 400 }
      );
    }

    // Normalize email
    const normalizedEmail = (email as string).toLowerCase().trim();

    // Password strength validation
    if (typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      return NextResponse.json(
        { error: "Password must contain uppercase, lowercase, and a number" },
        { status: 400 }
      );
    }

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      // If user exists but email is not verified, resend verification
      if (!existingUser.emailVerified && existingUser.hashedPassword) {
        const token = await createEmailVerificationToken(normalizedEmail);
        await sendVerificationEmail({
          to: normalizedEmail,
          name: existingUser.name || "there",
          token,
        });
        return NextResponse.json(
          { message: "Verification email resent. Please check your inbox.", requiresVerification: true },
          { status: 200 }
        );
      }

      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user + default workspace in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email: normalizedEmail,
          hashedPassword,
        },
      });

      const wsName = workspaceName || `${name}'s Workspace`;
      const workspace = await tx.workspace.create({
        data: {
          name: wsName,
          slug: generateSlug(wsName) + "-" + Date.now().toString(36),
          ownerId: user.id,
          members: {
            create: { userId: user.id, role: "OWNER" },
          },
        },
      });

      return { user, workspace };
    });

    // Create trial subscription for the new workspace
    await createTrialSubscription(result.workspace.id);

    // Generate verification token and send email
    const token = await createEmailVerificationToken(normalizedEmail);
    await sendVerificationEmail({ to: normalizedEmail, name, token });

    return NextResponse.json(
      {
        message: "Account created. Please check your email to verify your account.",
        requiresVerification: true,
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 }
    );
  }
}
