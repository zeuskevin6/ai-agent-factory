import { getServiceClient } from "@/lib/tenancy/rls";
import { embed } from "@/lib/kb/embed";
import { logger } from "@/lib/monitoring/logger";

/**
 * KB search optimised for voice agents:
 *   - Cosine threshold 0.40 (research-backed for voice queries)
 *   - Top-5 chunks by default
 *   - Total budget < 500ms
 *   - Emits structured metric for KB miss rate tracking
 *
 * The caller (tool webhook handler) is responsible for triggering a filler
 * utterance if total elapsed time exceeds ~200ms before returning.
 */

export interface KbHit {
  id: string;
  sourceId: string;
  content: string;
  similarity: number;
}

export async function searchKnowledge(args: {
  workspaceId: string;
  query: string;
  topK?: number;
  minSimilarity?: number;
}): Promise<{ hits: KbHit[]; elapsedMs: number; embedMs: number }> {
  const startedAt = Date.now();
  const topK = args.topK ?? 5;
  const minSimilarity = args.minSimilarity ?? 0.4;

  // 1. Embed the query.
  const embedStart = Date.now();
  const queryEmbedding = await embed(args.query);
  const embedMs = Date.now() - embedStart;

  // 2. Vector search via the SECURITY DEFINER function (bypasses RLS).
  //    Workspace isolation is enforced by the workspace_id parameter.
  const supabase = getServiceClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("match_kb_chunks", {
    query_embedding: queryEmbedding,
    workspace_id: args.workspaceId,
    match_count: topK,
    match_threshold: minSimilarity,
  });

  const elapsedMs = Date.now() - startedAt;

  if (error) {
    logger.error("KB search failed", {
      workspaceId: args.workspaceId,
      error: error.message,
      elapsedMs,
    });
    return { hits: [], elapsedMs, embedMs };
  }

  const hits = (data ?? []) as KbHit[];

  logger.info("KB search complete", {
    workspaceId: args.workspaceId,
    queryLen: args.query.length,
    hitCount: hits.length,
    embedMs,
    elapsedMs,
    miss: hits.length === 0,
  });

  return { hits, elapsedMs, embedMs };
}

/**
 * Formats KB hits into a single string for the LLM context.
 * Keeps total length under ~1500 chars to stay within voice latency budgets.
 */
export function formatHitsForLLM(hits: KbHit[], maxChars = 1500): string {
  if (hits.length === 0) {
    return "No relevant information found in the knowledge base.";
  }

  let out = "";
  for (const hit of hits) {
    const next = `[Source ${hit.sourceId.slice(0, 8)}, score ${hit.similarity.toFixed(2)}]\n${hit.content}\n\n`;
    if (out.length + next.length > maxChars) break;
    out += next;
  }
  return out.trim();
}
