import crypto from "crypto";
import { prisma } from "@/lib/db";

const EMAIL_VERIFICATION_EXPIRY_HOURS = 24;

function generateSecureToken(): string {
  return crypto.randomBytes(48).toString("base64url");
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createEmailVerificationToken(email: string): Promise<string> {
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
    await prisma.emailVerificationToken.delete({
      where: { id: token.id },
    });
    return { valid: false, error: "Verification link has expired. Please request a new one." } as const;
  }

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
