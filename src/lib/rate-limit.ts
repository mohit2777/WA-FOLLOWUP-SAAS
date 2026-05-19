import { prisma } from "@/lib/db";

export interface RateLimitConfig {
  limit: number;
  windowSeconds: number;
}

export const RATE_LIMITS = {
  auth: { limit: 5, windowSeconds: 300 },
  api: { limit: 60, windowSeconds: 60 },
  webhook: { limit: 200, windowSeconds: 60 },
  upload: { limit: 10, windowSeconds: 60 },
} as const;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

const THROTTLE_SCOPE = {
  RATE_LIMIT: "rate_limit",
  LOGIN_LOCKOUT: "login_lockout",
} as const;

const LOGIN_LOCKOUT = {
  maxAttempts: 5,
  lockoutDurationMs: 15 * 60 * 1000,
};

let lastCleanupAt = 0;

async function maybeCleanupSecurityThrottle() {
  const now = Date.now();
  if (now - lastCleanupAt < 5 * 60 * 1000) return;
  lastCleanupAt = now;

  await prisma.securityThrottle.deleteMany({
    where: {
      AND: [
        { resetAt: { lt: new Date(now - 24 * 60 * 60 * 1000) } },
        {
          OR: [
            { blockedUntil: null },
            { blockedUntil: { lt: new Date(now - 24 * 60 * 60 * 1000) } },
          ],
        },
      ],
    },
  });
}

function getRateLimitScope(key: string) {
  const [scope] = key.split(":");
  return `${THROTTLE_SCOPE.RATE_LIMIT}:${scope || "global"}`;
}

export async function checkRateLimit(
  key: string,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  await maybeCleanupSecurityThrottle();

  const now = new Date();
  const nextResetAt = new Date(now.getTime() + config.windowSeconds * 1000);
  const scope = getRateLimitScope(key);
  const existing = await prisma.securityThrottle.findUnique({
    where: { key },
  });

  if (!existing || existing.resetAt <= now) {
    await prisma.securityThrottle.upsert({
      where: { key },
      create: {
        key,
        scope,
        count: 1,
        resetAt: nextResetAt,
      },
      update: {
        scope,
        count: 1,
        resetAt: nextResetAt,
        blockedUntil: null,
      },
    });

    return {
      allowed: true,
      remaining: config.limit - 1,
      resetAt: nextResetAt.getTime(),
    };
  }

  if (existing.count >= config.limit) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: existing.resetAt.getTime(),
    };
  }

  const updated = await prisma.securityThrottle.update({
    where: { key },
    data: {
      count: { increment: 1 },
    },
  });

  return {
    allowed: true,
    remaining: Math.max(0, config.limit - updated.count),
    resetAt: updated.resetAt.getTime(),
  };
}

export function getRateLimitKey(ip: string | null, prefix: string): string {
  const normalizedIp = ip?.split(",")[0]?.trim() || "unknown";
  return `${prefix}:${normalizedIp}`;
}

export async function checkLoginLockout(
  email: string
): Promise<{ locked: boolean; remainingMs?: number }> {
  await maybeCleanupSecurityThrottle();

  const key = `login:${email.toLowerCase()}`;
  const now = new Date();
  const entry = await prisma.securityThrottle.findUnique({
    where: { key },
  });

  if (!entry) return { locked: false };

  if (entry.blockedUntil && entry.blockedUntil > now) {
    return {
      locked: true,
      remainingMs: entry.blockedUntil.getTime() - now.getTime(),
    };
  }

  if ((entry.blockedUntil && entry.blockedUntil <= now) || entry.resetAt <= now) {
    await prisma.securityThrottle.deleteMany({
      where: { key },
    });
  }

  return { locked: false };
}

export async function recordFailedLogin(email: string): Promise<void> {
  await maybeCleanupSecurityThrottle();

  const key = `login:${email.toLowerCase()}`;
  const now = new Date();
  const windowEndsAt = new Date(now.getTime() + LOGIN_LOCKOUT.lockoutDurationMs);
  const existing = await prisma.securityThrottle.findUnique({
    where: { key },
  });

  const nextCount = !existing || existing.resetAt <= now ? 1 : existing.count + 1;
  const blockedUntil =
    nextCount >= LOGIN_LOCKOUT.maxAttempts
      ? new Date(now.getTime() + LOGIN_LOCKOUT.lockoutDurationMs)
      : null;

  await prisma.securityThrottle.upsert({
    where: { key },
    create: {
      key,
      scope: THROTTLE_SCOPE.LOGIN_LOCKOUT,
      count: nextCount,
      resetAt: windowEndsAt,
      blockedUntil,
    },
    update: {
      scope: THROTTLE_SCOPE.LOGIN_LOCKOUT,
      count: nextCount,
      resetAt: windowEndsAt,
      blockedUntil,
    },
  });
}

export async function clearLoginAttempts(email: string): Promise<void> {
  await prisma.securityThrottle.deleteMany({
    where: { key: `login:${email.toLowerCase()}` },
  });
}
