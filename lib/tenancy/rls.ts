import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Module-level singleton — avoids creating a new HTTP client on every call.
let _serviceClient: ReturnType<typeof createClient> | null = null;

/**
 * Returns a Supabase client with RLS bypassed (service role).
 * Use ONLY for:
 *   1. Raw vector search via match_kb_chunks() — pgvector queries Prisma can't run.
 *   2. Admin/seed operations that intentionally span all workspaces.
 *
 * For all tenant data queries use wsDb() from lib/tenancy/prisma-workspace.ts
 * which enforces workspace scoping at the Prisma layer.
 * Never expose this client to the browser.
 */
export function getServiceClient() {
  if (!_serviceClient) {
    _serviceClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });
  }
  return _serviceClient;
}

/**
 * Returns a Supabase client whose Postgres session is scoped to a workspace.
 * Used exclusively for raw pgvector calls (match_kb_chunks).
 *
 * NOTE: The service role still bypasses RLS — workspace isolation for
 * pgvector queries is enforced by the workspace_id parameter passed to
 * match_kb_chunks(), not by RLS. Callers must validate that the workspaceId
 * belongs to the authenticated user before invoking.
 */
export async function getWorkspaceClient(workspaceId: string) {
  const client = getServiceClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (client as any).rpc("set_workspace_id", {
    workspace_id: workspaceId,
  });

  if (error) {
    throw new Error(
      `Failed to set workspace context for ${workspaceId}: ${(error as { message: string }).message}`
    );
  }

  return client;
}

/**
 * Checks whether the given Clerk user ID has access to the given workspace.
 * Returns the user's role or null if no access.
 */
export async function assertWorkspaceAccess(
  clerkUserId: string,
  workspaceId: string
): Promise<{ role: string } | null> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("workspace_users")
    .select("role")
    .eq("clerk_user_id", clerkUserId)
    .eq("workspace_id", workspaceId)
    .single();

  if (error || !data) return null;
  return { role: (data as { role: string }).role };
}
