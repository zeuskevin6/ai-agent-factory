-- Add n8nWebhookUrl column to Workspace model
-- Referenced by app/api/agents/[id]/deploy/route.ts and lib/voice/tools/handlers.ts
-- per-workspace n8n webhook for dispatching workflow events (booking, lead, transfer)

ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS "n8nWebhookUrl" text;
