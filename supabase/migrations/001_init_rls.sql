-- Enable pgvector extension
create extension if not exists vector with schema extensions;

-- ─── RLS helper function ────────────────────────────────────────────────────
-- Called by the platform backend to scope every query to a workspace.
create or replace function set_workspace_id(workspace_id text)
returns void
language plpgsql
security definer
as $$
begin
  perform set_config('app.workspace_id', workspace_id, true);
end;
$$;

-- ─── Enable RLS on tenant tables ────────────────────────────────────────────
alter table workspaces        enable row level security;
alter table workspace_users   enable row level security;
alter table templates         enable row level security;
alter table agents            enable row level security;
alter table agent_channels    enable row level security;
alter table kb_sources        enable row level security;
alter table kb_chunks         enable row level security;
alter table conversations     enable row level security;
alter table messages          enable row level security;
alter table workflow_events   enable row level security;
alter table prompts           enable row level security;
alter table billing_meters    enable row level security;

-- ─── RLS policies ────────────────────────────────────────────────────────────
-- All use current_setting('app.workspace_id') set by set_workspace_id()
-- Service role bypasses RLS entirely (used for super-admin operations).

-- workspaces: accessible only when workspace_id matches
create policy "workspace_isolation" on workspaces
  using (id = current_setting('app.workspace_id', true));

-- workspace_users
create policy "workspace_user_isolation" on workspace_users
  using (workspace_id = current_setting('app.workspace_id', true));

-- templates: global templates (workspace_id IS NULL) are always readable
create policy "template_isolation" on templates
  using (
    workspace_id = current_setting('app.workspace_id', true)
    or workspace_id is null
  );

-- agents
create policy "agent_isolation" on agents
  using (workspace_id = current_setting('app.workspace_id', true));

-- agent_channels (access via agent's workspace)
create policy "agent_channel_isolation" on agent_channels
  using (
    agent_id in (
      select id from agents
      where workspace_id = current_setting('app.workspace_id', true)
    )
  );

-- kb_sources
create policy "kb_source_isolation" on kb_sources
  using (workspace_id = current_setting('app.workspace_id', true));

-- kb_chunks
create policy "kb_chunk_isolation" on kb_chunks
  using (workspace_id = current_setting('app.workspace_id', true));

-- conversations
create policy "conversation_isolation" on conversations
  using (workspace_id = current_setting('app.workspace_id', true));

-- messages (access via conversation's workspace)
create policy "message_isolation" on messages
  using (
    conversation_id in (
      select id from conversations
      where workspace_id = current_setting('app.workspace_id', true)
    )
  );

-- workflow_events
create policy "workflow_event_isolation" on workflow_events
  using (workspace_id = current_setting('app.workspace_id', true));

-- prompts
create policy "prompt_isolation" on prompts
  using (workspace_id = current_setting('app.workspace_id', true));

-- billing_meters
create policy "billing_meter_isolation" on billing_meters
  using (workspace_id = current_setting('app.workspace_id', true));

-- ─── Vector similarity search function ──────────────────────────────────────
-- Used by search_knowledge tool. Returns top-k chunks for a workspace.
create or replace function match_kb_chunks(
  query_embedding vector(1536),
  workspace_id    text,
  match_count     int default 5,
  match_threshold float default 0.75
)
returns table (
  id          text,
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
