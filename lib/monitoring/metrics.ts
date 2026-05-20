import { Redis } from "@upstash/redis";
import { logger } from "@/lib/monitoring/logger";

/**
 * Lightweight metrics layer for voice-AI observability.
 *
 * Tracks the four metrics that matter most for an SMB-facing agent platform:
 *   1. Tool call success rate (per tool, per workspace)
 *   2. KB miss rate (search_knowledge returned 0 hits)
 *   3. End-to-end latency per tool
 *   4. Call completion rate (call.ended with summary)
 *
 * Storage: Upstash Redis sorted sets (sliding 24h window). Operator dashboard
 * reads aggregates; raw rows live in WorkflowEvent for offline analysis.
 *
 * Fails open — metrics never block real traffic.
 */

let _redis: Redis | null = null;

function redis(): Redis | null {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  if (!_redis) {
    _redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
  return _redis;
}

export interface ToolCallMetric {
  workspaceId: string;
  toolName: string;
  success: boolean;
  elapsedMs: number;
  metadata?: Record<string, unknown>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export async function recordToolCall(m: ToolCallMetric): Promise<void> {
  // Always log structured — production observability stacks (Axiom etc.)
  // ingest this directly from stdout.
  logger.info("tool.call", {
    workspaceId: m.workspaceId,
    toolName: m.toolName,
    success: m.success,
    durationMs: m.elapsedMs,
    ...m.metadata,
  });

  const r = redis();
  if (!r) return;

  const now = Date.now();
  const key = `metrics:tool:${m.workspaceId}:${m.toolName}`;

  try {
    const pipeline = r.pipeline();
    pipeline.zadd(key, {
      score: now,
      member: JSON.stringify({
        ts: now,
        success: m.success,
        elapsedMs: m.elapsedMs,
        ...m.metadata,
      }),
    });
    // Trim to 24h
    pipeline.zremrangebyscore(key, 0, now - DAY_MS);
    pipeline.expire(key, 60 * 60 * 25); // 25h TTL
    await pipeline.exec();
  } catch (err) {
    // Fail open
    logger.warn("metrics.write_failed", {
      error: err instanceof Error ? err.message : "unknown",
    });
  }
}

export interface ToolCallStats {
  totalCalls: number;
  successCount: number;
  failCount: number;
  successRate: number;
  p50Latency: number;
  p95Latency: number;
  kbMissRate?: number; // only meaningful for search_knowledge
}

/**
 * Returns aggregated stats for a workspace's tool over the last N hours.
 * Used by the operator analytics dashboard.
 */
export async function getToolStats(
  workspaceId: string,
  toolName: string,
  hours = 24
): Promise<ToolCallStats> {
  const r = redis();
  if (!r) {
    return {
      totalCalls: 0,
      successCount: 0,
      failCount: 0,
      successRate: 0,
      p50Latency: 0,
      p95Latency: 0,
    };
  }

  const key = `metrics:tool:${workspaceId}:${toolName}`;
  const since = Date.now() - hours * 60 * 60 * 1000;
  const raw = (await r.zrange(key, since, "+inf", { byScore: true })) as string[];

  if (raw.length === 0) {
    return {
      totalCalls: 0,
      successCount: 0,
      failCount: 0,
      successRate: 0,
      p50Latency: 0,
      p95Latency: 0,
    };
  }

  const rows = raw.map((s) => JSON.parse(s) as { success: boolean; elapsedMs: number; kbMiss?: boolean });
  const successCount = rows.filter((r) => r.success).length;
  const latencies = rows.map((r) => r.elapsedMs).sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)];
  const p95 = latencies[Math.floor(latencies.length * 0.95)];

  const kbMissCount = rows.filter((r) => r.kbMiss === true).length;
  const kbMissRate =
    toolName === "search_knowledge" && rows.length > 0
      ? kbMissCount / rows.length
      : undefined;

  return {
    totalCalls: rows.length,
    successCount,
    failCount: rows.length - successCount,
    successRate: successCount / rows.length,
    p50Latency: p50 ?? 0,
    p95Latency: p95 ?? 0,
    kbMissRate,
  };
}
