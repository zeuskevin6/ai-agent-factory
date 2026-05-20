import OpenAI from "openai";

/**
 * Thin wrapper around OpenAI embeddings. Default model:
 *   text-embedding-3-small — 1536 dims, ~$0.02 / 1M tokens, ~200ms latency.
 *
 * Schema column on kb_chunks is vector(1536), so the dimension is fixed.
 */

const EMBEDDING_MODEL = "text-embedding-3-small";
const DIMENSIONS = 1536;

let _client: OpenAI | null = null;

function client(): OpenAI {
  if (!_client) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not set");
    }
    _client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return _client;
}

export async function embed(text: string): Promise<number[]> {
  const r = await client().embeddings.create({
    model: EMBEDDING_MODEL,
    input: text,
    dimensions: DIMENSIONS,
  });
  return r.data[0].embedding;
}

/**
 * Batch embed many texts. OpenAI allows up to 2048 inputs per call,
 * but we limit to 96 to stay under the 8192-token-per-input ceiling
 * combined with typical SMB content.
 */
export async function embedMany(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const BATCH = 96;
  const out: number[][] = [];

  for (let i = 0; i < texts.length; i += BATCH) {
    const batch = texts.slice(i, i + BATCH);
    const r = await client().embeddings.create({
      model: EMBEDDING_MODEL,
      input: batch,
      dimensions: DIMENSIONS,
    });
    for (const item of r.data) out.push(item.embedding);
  }

  return out;
}

export const EMBEDDING_DIMENSIONS = DIMENSIONS;
export const EMBEDDING_MODEL_NAME = EMBEDDING_MODEL;
