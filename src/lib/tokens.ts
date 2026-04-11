import crypto from "crypto";
import { prisma } from "@/lib/db";

const EMAIL_VERIFICATION_EXPIRY_HOURS = 24;
const PASSWORD_RESET_EXPIRY_HOURS = 1;

/**
 * Generate a cryptographically secure token (URL-safe base64, 48 bytes = 64 chars)
 */
function generateSecureToken(): string {
  return crypto.randomBytes(48).toString("base64url");
}

/**
 * Hash a token before storing in DB (prevents DB-leak token misuse)
 */
function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// ─── EMAIL VERIFICATION TOKENS ─────────────────────────────────

export async function createEmailVerificationToken(email: string): Promise<string> {
  // Delete any existing tokens for this email
  await prisma.emailVerificationToken.deleteMany({
    where: { email },
  });

  const rawToken = generateSecureToken();
  const hashedToken = hashToken(rawToken);

  await prisma.emailVerificationToken.create({
    data: {
      email,
      token: hashedToken,
      expires: new Date(Date.now() + EMAIL_VERIFICATION_EXPIRY_HOURS * 60 * 60 * 1000),
    },
  });

  // Return the raw token (sent via email), not the hash (stored in DB)
  return rawToken;
}

export async function validateEmailVerificationToken(rawToken: string) {
  const hashedToken = hashToken(rawToken);

  const token = await prisma.emailVerificationToken.findUnique({
    where: { token: hashedToken },
  });

  if (!token) {
    return { valid: false, error: "Invalid verification link" } as const;
  }

  if (token.expires < new Date()) {
    // Clean up expired token
    await prisma.emailVerificationToken.delete({
      where: { id: token.id },
    });
    return { valid: false, error: "Verification link has expired. Please request a new one." } as const;
  }

  // Mark user as verified and delete the token atomically
  await prisma.$transaction([
    prisma.user.update({
      where: { email: token.email },
      data: { emailVerified: new Date() },
    }),
    prisma.emailVerificationToken.delete({
      where: { id: token.id },
    }),
  ]);

  return { valid: true, email: token.email } as const;
}

// ─── PASSWORD RESET TOKENS ────────────────────────────────────

export async function createPasswordResetToken(email: string): Promise<string> {
  // Delete any existing tokens for this email
  await prisma.passwordResetToken.deleteMany({
    where: { email },
  });

  const rawToken = generateSecureToken();
  const hashedToken = hashToken(rawToken);

  await prisma.passwordResetToken.create({
    data: {
      email,
      token: hashedToken,
      expires: new Date(Date.now() + PASSWORD_RESET_EXPIRY_HOURS * 60 * 60 * 1000),
    },
  });

  return rawToken;
}

export async function validatePasswordResetToken(rawToken: string) {
  const hashedToken = hashToken(rawToken);

  const token = await prisma.passwordResetToken.findUnique({
    where: { token: hashedToken },
  });

  if (!token) {
    return { valid: false, error: "Invalid or already used reset link" } as const;
  }

  if (token.expires < new Date()) {
    await prisma.passwordResetToken.delete({
      where: { id: token.id },
    });
    return { valid: false, error: "Reset link has expired. Please request a new one." } as const;
  }

  return { valid: true, email: token.email, tokenId: token.id } as const;
}

export async function consumePasswordResetToken(tokenId: string) {
  await prisma.passwordResetToken.delete({
    where: { id: tokenId },
  });
}
