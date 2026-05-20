/**
 * Recursive character splitter tuned for voice-AI knowledge bases.
 *
 * Research-backed defaults:
 *   - chunkSize: 512 characters — short enough to fit narrowly scoped LLM
 *     prompts, long enough to retain a useful answer fragment.
 *   - overlap:    50 characters — preserves entity continuity across splits.
 *
 * Splits prefer paragraph → newline → sentence → word → character boundaries
 * before falling back to a hard cut.
 */
export interface ChunkOptions {
  chunkSize?: number;
  overlap?: number;
  separators?: string[];
}

const DEFAULT_SEPARATORS = ["\n\n", "\n", ". ", "? ", "! ", "; ", ", ", " ", ""];

export interface Chunk {
  index: number;
  content: string;
  tokenCount: number; // rough estimate, content.length / 4
}

export function chunkText(text: string, options: ChunkOptions = {}): Chunk[] {
  const chunkSize = options.chunkSize ?? 512;
  const overlap = options.overlap ?? 50;
  const separators = options.separators ?? DEFAULT_SEPARATORS;

  const cleaned = text.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").trim();
  if (!cleaned) return [];

  const pieces = splitRecursive(cleaned, separators, chunkSize);
  const chunks: Chunk[] = [];
  let buffer = "";

  for (const piece of pieces) {
    if ((buffer + piece).length > chunkSize && buffer) {
      pushChunk(chunks, buffer);
      // Carry overlap forward — preserves entity continuity (names, dates, etc.)
      buffer = tail(buffer, overlap) + piece;
    } else {
      buffer += piece;
    }
  }

  if (buffer.trim()) pushChunk(chunks, buffer);
  return chunks;
}

function pushChunk(out: Chunk[], content: string) {
  const trimmed = content.trim();
  if (!trimmed) return;
  out.push({
    index: out.length,
    content: trimmed,
    tokenCount: Math.ceil(trimmed.length / 4),
  });
}

function tail(s: string, n: number): string {
  return s.length <= n ? s : s.slice(s.length - n);
}

function splitRecursive(
  text: string,
  separators: string[],
  maxSize: number
): string[] {
  if (text.length <= maxSize) return [text];
  const [sep, ...rest] = separators;
  if (!sep && sep !== "") {
    // No separators left — hard cut.
    const out: string[] = [];
    for (let i = 0; i < text.length; i += maxSize) {
      out.push(text.slice(i, i + maxSize));
    }
    return out;
  }

  const parts =
    sep === "" ? text.split("") : text.split(sep).filter((p) => p !== "");
  const out: string[] = [];

  for (const part of parts) {
    const withSep = sep && out.length > 0 ? sep + part : part;
    if (withSep.length <= maxSize) {
      out.push(withSep);
    } else {
      out.push(...splitRecursive(withSep, rest, maxSize));
    }
  }

  return out;
}
