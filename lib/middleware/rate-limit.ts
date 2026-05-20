import { NextRequest, NextResponse } from "next/server";
import { Redis } from "@upstash/redis";

let redis: Redis | null = null;

function getRedis(): Redis | null {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  if (!redis) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
  return redis;
}

export interface RateLimitConfig {
  /** Window size in seconds */
  windowSec: number;
  /** Max requests per window */
  maxRequests: number;
  /** Key prefix for namespacing */
  prefix: string;
}

const DEFAULTS: RateLimitConfig = {
  windowSec: 60,
  maxRequests: 100,
  prefix: "rl",
};

/**
 * Sliding-window rate limiter backed by Upstash Redis.
 * Falls back silently (allows request) if Redis is not configured,
 * so local dev works without Redis.
 *
 * Returns null on success, or a 429 NextResponse on rate limit exceeded.
 */
export async function rateLimit(
  req: NextRequest,
  config: Partial<RateLimitConfig> = {}
): Promise<NextResponse | null> {
  const r = getRedis();
  if (!r) return null; // Redis not configured — allow in dev

  const { windowSec, maxRequests, prefix } = { ...DEFAULTS, ...config };

  // Key by IP + route for isolation
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown";
  const route = new URL(req.url).pathname;
  const key = `${prefix}:${route}:${ip}`;
  const now = Date.now();
  const windowStart = now - windowSec * 1000;

  try {
    const pipeline = r.pipeline();
    pipeline.zremrangebyscore(key, 0, windowStart);
    pipeline.zadd(key, { score: now, member: `${now}-${Math.random()}` });
    pipeline.zcard(key);
    pipeline.expire(key, windowSec);
    const results = await pipeline.exec();

    const count = results[2] as number;

    if (count > maxRequests) {
      return NextResponse.json(
        { error: "Too many requests" },
        {
          status: 429,
          headers: {
            "Retry-After": String(windowSec),
            "X-RateLimit-Limit": String(maxRequests),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(Math.ceil((now + windowSec * 1000) / 1000)),
          },
        }
      );
    }

    return null; // Under limit — allow
  } catch {
    // Redis error — fail open (allow request) to avoid blocking legitimate traffic
    return null;
  }
}
