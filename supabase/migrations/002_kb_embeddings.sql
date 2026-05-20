-- Add pgvector embedding column to kb_chunks (after Prisma creates the table)
alter table kb_chunks
  add column if not exists embedding vector(1536);

-- Index for cosine similarity search (HNSW — better recall than IVFFlat for < 1M vectors)
create index if not exists kb_chunks_embedding_idx
  on kb_chunks
  using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);
