/**
 * In-memory rate limiter with sliding window.
 *
 * LIMITATION: On serverless platforms (Vercel), each function invocation
 * gets its own memory, so rate limits are not shared across instances.
 * This still provides protection within a single warm instance.
 * For stronger protection, upgrade to Redis/Upstash-backed rate limiting.
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

// Clean up expired entries periodically
setInterval(() => {
  const now = Date.now();
  store.forEach((entry, key) => {
    if (entry.resetAt < now) store.delete(key);
  });
}, 60_000); // every 60s

interface RateLimitConfig {
  /** Max requests allowed in the window */
  limit: number;
  /** Window duration in seconds */
  windowSeconds: number;
}

export const RATE_LIMITS = {
  auth: { limit: 5, windowSeconds: 300 },         // 5 attempts per 5 min
  api: { limit: 60, windowSeconds: 60 },           // 60 req/min
  webhook: { limit: 200, windowSeconds: 60 },      // 200 req/min for webhooks
  upload: { limit: 10, windowSeconds: 60 },        // 10 uploads/min
} as const;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export function checkRateLimit(
  key: string,
  config: RateLimitConfig
): RateLimitResult {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt < now) {
    // Fresh window
    store.set(key, { count: 1, resetAt: now + config.windowSeconds * 1000 });
    return { allowed: true, remaining: config.limit - 1, resetAt: now + config.windowSeconds * 1000 };
  }

  if (entry.count >= config.limit) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }

  entry.count++;
  return { allowed: true, remaining: config.limit - entry.count, resetAt: entry.resetAt };
}

/**
 * Helper to get a rate limit key from request (IP + optional path prefix).
 */
export function getRateLimitKey(ip: string | null, prefix: string): string {
  return `${prefix}:${ip || "unknown"}`;
}

// ─── ACCOUNT LOCKOUT (S11) ─────────────────────────────────────

const LOGIN_LOCKOUT = {
  maxAttempts: 5,
  lockoutDurationMs: 15 * 60 * 1000, // 15 minutes
};

interface LoginAttempt {
  attempts: number;
  lockedUntil: number | null;
}

const loginAttempts = new Map<string, LoginAttempt>();

export function checkLoginLockout(email: string): { locked: boolean; remainingMs?: number } {
  const key = `login:${email.toLowerCase()}`;
  const entry = loginAttempts.get(key);

  if (!entry) return { locked: false };

  if (entry.lockedUntil && entry.lockedUntil > Date.now()) {
    return { locked: true, remainingMs: entry.lockedUntil - Date.now() };
  }

  // Lockout expired, reset
  if (entry.lockedUntil && entry.lockedUntil <= Date.now()) {
    loginAttempts.delete(key);
    return { locked: false };
  }

  return { locked: false };
}

export function recordFailedLogin(email: string): void {
  const key = `login:${email.toLowerCase()}`;
  const entry = loginAttempts.get(key) || { attempts: 0, lockedUntil: null };

  entry.attempts++;
  if (entry.attempts >= LOGIN_LOCKOUT.maxAttempts) {
    entry.lockedUntil = Date.now() + LOGIN_LOCKOUT.lockoutDurationMs;
  }

  loginAttempts.set(key, entry);
}

export function clearLoginAttempts(email: string): void {
  loginAttempts.delete(`login:${email.toLowerCase()}`);
}
