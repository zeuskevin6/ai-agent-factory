-- Fix similarity threshold for voice retrieval.
-- Research finding: query-to-document cosine similarity for voice agent
-- queries typically lands in the 0.30–0.55 range. A 0.75 threshold causes
-- excessive misses. Production voice systems target 0.40.

drop function if exists match_kb_chunks;

create or replace function match_kb_chunks(
  query_embedding vector(1536),
  workspace_id    text,
  match_count     int   default 5,
  match_threshold float default 0.40   -- was 0.75 — too strict for voice
)
returns table (
  id          text,
  source_id   text,
  content     text,
  similarity  float
)
language plpgsql
security definer
as $$
begin
  return query
  select
    kc.id::text,
    kc.source_id::text,
    kc.content,
    1 - (kc.embedding <=> query_embedding) as similarity
  from kb_chunks kc
  where
    kc.workspace_id = match_kb_chunks.workspace_id
    and 1 - (kc.embedding <=> query_embedding) > match_threshold
  order by kc.embedding <=> query_embedding
  limit match_count;
end;
$$;

-- Index to accelerate workspace-scoped queries combined with vector search
create index if not exists kb_chunks_workspace_idx on kb_chunks (workspace_id);
