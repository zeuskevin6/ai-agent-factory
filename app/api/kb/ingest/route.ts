import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";
import { ingestKbSource } from "@/lib/kb/ingest";
import { logger } from "@/lib/monitoring/logger";

/**
 * Ingests a knowledge base source for a workspace.
 * Accepts plain text in JSON, or a URL to fetch.
 *
 * POST /api/kb/ingest
 * Body: { workspaceId, type: "TEXT" | "URL", uri, title?, content? }
 *
 * For PDF/DOCX uploads, the dashboard handles parsing client-side and posts
 * the extracted text here. Server-side PDF parsing lives in Phase 1.5.
 */
export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: {
    workspaceId: string;
    type: "TEXT" | "URL" | "PDF" | "DOCX";
    uri: string;
    title?: string;
    content?: string;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.workspaceId || !body.type || !body.uri) {
    return NextResponse.json(
      { error: "Missing workspaceId, type, or uri" },
      { status: 400 }
    );
  }

  const access = await assertWorkspaceAccess(userId, body.workspaceId);
  if (!access) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // Resolve content to text
  let rawText: string;
  if (body.type === "TEXT" && body.content) {
    rawText = body.content;
  } else if (body.type === "URL") {
    try {
      const r = await fetch(body.uri, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`Fetch failed: ${r.status}`);
      rawText = await r.text();
      // Strip HTML for cleaner ingestion
      rawText = rawText.replace(/<script[\s\S]*?<\/script>/gi, "")
                       .replace(/<style[\s\S]*?<\/style>/gi, "")
                       .replace(/<[^>]+>/g, " ")
                       .replace(/\s+/g, " ");
    } catch (err) {
      return NextResponse.json(
        { error: `URL fetch failed: ${err instanceof Error ? err.message : "unknown"}` },
        { status: 400 }
      );
    }
  } else if (body.content) {
    // PDF/DOCX text was extracted client-side and passed as content
    rawText = body.content;
  } else {
    return NextResponse.json(
      { error: "Content required for non-URL sources" },
      { status: 400 }
    );
  }

  try {
    const result = await ingestKbSource({
      workspaceId: body.workspaceId,
      type: body.type,
      uri: body.uri,
      title: body.title,
      rawText,
    });

    logger.info("kb.ingest.success", {
      workspaceId: body.workspaceId,
      sourceId: result.sourceId,
      chunkCount: result.chunkCount,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ingest failed";
    logger.error("kb.ingest.failed", { workspaceId: body.workspaceId, error: message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
