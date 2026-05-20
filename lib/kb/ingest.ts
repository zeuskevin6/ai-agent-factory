import crypto from "crypto";
import { chunkText } from "@/lib/kb/chunker";
import { embedMany } from "@/lib/kb/embed";
import { getServiceClient } from "@/lib/tenancy/rls";
import { wsDb } from "@/lib/tenancy/prisma-workspace";
import { logger } from "@/lib/monitoring/logger";

export type KbSourceType = "PDF" | "DOCX" | "URL" | "TEXT";

/**
 * Ingests a knowledge base source for a workspace:
 *
 *   text → chunk (512 / 50 overlap)
 *        → embed (text-embedding-3-small, 1536 dims)
 *        → upsert kb_chunks row + raw SQL UPDATE to set vector(1536) embedding
 *
 * Returns the source id and chunk count. Designed to be called from a
 * background job (Upstash queue) but works synchronously for small files.
 */
export async function ingestKbSource(args: {
  workspaceId: string;
  type: KbSourceType;
  uri: string;
  title?: string;
  rawText: string;
}): Promise<{ sourceId: string; chunkCount: number }> {
  const db = wsDb(args.workspaceId);
  const startedAt = Date.now();

  // 1. Compute content hash for change detection on re-ingest.
  const hash = crypto.createHash("sha256").update(args.rawText).digest("hex");

  // 2. Create or reuse the source row.
  // wsDb extension auto-injects workspaceId; we declare it for type safety.
  const source = await db.kbSource.create({
    data: {
      workspaceId: args.workspaceId,
      type: args.type,
      uri: args.uri,
      title: args.title ?? args.uri,
      hash,
      status: "PROCESSING",
    },
  });

  try {
    // 3. Chunk + embed.
    const chunks = chunkText(args.rawText, { chunkSize: 512, overlap: 50 });
    if (chunks.length === 0) {
      await db.kbSource.update({
        where: { id: source.id },
        data: { status: "DONE", errorMsg: "Source had no text content" },
      });
      return { sourceId: source.id, chunkCount: 0 };
    }

    const embeddings = await embedMany(chunks.map((c) => c.content));

    // 4. Persist chunks (Prisma handles the relational fields).
    const inserted = await Promise.all(
      chunks.map((chunk) =>
        db.kbChunk.create({
          data: {
            workspaceId: args.workspaceId,
            sourceId: source.id,
            content: chunk.content,
            chunkIndex: chunk.index,
            tokenCount: chunk.tokenCount,
          },
        })
      )
    );

    // 5. Update embeddings via raw SQL — Prisma can't write to vector columns.
    const supabase = getServiceClient();
    await Promise.all(
      inserted.map((row, i) =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (supabase as any).rpc("set_kb_chunk_embedding", {
          chunk_id: row.id,
          embedding_vec: embeddings[i],
        })
      )
    );

    await db.kbSource.update({
      where: { id: source.id },
      data: { status: "DONE" },
    });

    logger.info("KB source ingested", {
      sourceId: source.id,
      chunkCount: chunks.length,
      durationMs: Date.now() - startedAt,
    });

    return { sourceId: source.id, chunkCount: chunks.length };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown ingest error";
    await db.kbSource.update({
      where: { id: source.id },
      data: { status: "FAILED", errorMsg: message },
    });
    logger.error("KB ingest failed", { sourceId: source.id, error: message });
    throw err;
  }
}
