-- SQL helper for setting a chunk's embedding from application code.
-- Prisma cannot write vector columns directly; this RPC bridges that gap.

create or replace function set_kb_chunk_embedding(
  chunk_id      text,
  embedding_vec vector(1536)
)
returns void
language plpgsql
security definer
as $$
begin
  update kb_chunks
     set embedding = embedding_vec
   where id = chunk_id;
end;
$$;
