import { createHash } from "crypto";

import { prisma } from "@/lib/db";

export function hashApiKey(rawKey: string) {
  return createHash("sha256").update(rawKey).digest("hex");
}

export async function authenticateWorkspaceApiKey(rawKey: string) {
  const token = rawKey.trim();
  if (!token) return null;

  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash: hashApiKey(token) },
    select: {
      id: true,
      workspaceId: true,
      expiresAt: true,
    },
  });

  if (!apiKey) return null;
  if (apiKey.expiresAt && apiKey.expiresAt < new Date()) return null;

  await prisma.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  });

  return {
    apiKeyId: apiKey.id,
    workspaceId: apiKey.workspaceId,
  };
}

export function readBearerToken(authHeader: string | null) {
  if (!authHeader) return "";
  const [scheme, value] = authHeader.split(/\s+/, 2);
  if (!scheme || scheme.toLowerCase() !== "bearer") {
    return "";
  }
  return value?.trim() || "";
}
