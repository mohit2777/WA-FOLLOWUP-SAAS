import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit, getRateLimitKey, type RateLimitConfig } from "@/lib/rate-limit";

export function getRequestIp(req: NextRequest) {
  return req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
}

export async function enforceRateLimit(
  req: NextRequest,
  prefix: string,
  config: RateLimitConfig
) {
  const result = await checkRateLimit(
    getRateLimitKey(getRequestIp(req), prefix),
    config
  );

  if (result.allowed) {
    return null;
  }

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((result.resetAt - Date.now()) / 1000)
  );

  return NextResponse.json(
    { error: "Too many requests. Please try again later." },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
      },
    }
  );
}
