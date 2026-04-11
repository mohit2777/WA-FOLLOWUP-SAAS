import { NextRequest, NextResponse } from "next/server";
import { validateEmailVerificationToken } from "@/lib/tokens";
import { sendWelcomeEmail } from "@/lib/email";
import { prisma } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const { token } = await req.json();

    if (!token || typeof token !== "string") {
      return NextResponse.json(
        { error: "Verification token is required" },
        { status: 400 }
      );
    }

    const result = await validateEmailVerificationToken(token);

    if (!result.valid) {
      return NextResponse.json(
        { error: result.error },
        { status: 400 }
      );
    }

    // Send welcome email after successful verification
    const user = await prisma.user.findUnique({
      where: { email: result.email },
      select: { name: true, email: true },
    });

    if (user) {
      await sendWelcomeEmail({ to: user.email, name: user.name || "there" });
    }

    return NextResponse.json({
      message: "Email verified successfully. You can now sign in.",
    });
  } catch (error) {
    console.error("Email verification error:", error);
    return NextResponse.json(
      { error: "Verification failed. Please try again." },
      { status: 500 }
    );
  }
}
