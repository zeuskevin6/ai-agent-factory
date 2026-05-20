import { db } from "@/lib/db";

/**
 * Models that have a direct workspaceId column.
 * These get automatic workspace scoping on all reads and writes.
 *
 * Models WITHOUT direct workspaceId (Template, AgentChannel, Message, Workspace)
 * must be filtered manually — they use id-based access or indirect joins.
 */
const WORKSPACE_SCOPED_MODELS = new Set([
  "workspaceUser",
  "agent",
  "kbSource",
  "kbChunk",
  "conversation",
  "workflowEvent",
  "prompt",
  "billingMeter",
]);

const READ_OPS = new Set([
  "findMany",
  "findFirst",
  "findUnique",
  "findUniqueOrThrow",
  "findFirstOrThrow",
  "count",
  "aggregate",
  "groupBy",
]);

const MUTATION_OPS = new Set(["update", "delete", "updateMany", "deleteMany"]);

type AnyArgs = Record<string, unknown>;
type QueryFn = (args: AnyArgs) => Promise<unknown>;

/**
 * Returns a Prisma client that automatically enforces workspace isolation
 * on every query for tenant-scoped models.
 *
 * ALWAYS use this instead of the raw `db` client inside request handlers.
 * Using raw `db` for tenant data is a cross-workspace data leak.
 *
 * Usage:
 *   const client = wsDb(workspaceId);
 *   const agents = await client.agent.findMany(); // workspaceId auto-added
 *
 * Models still needing manual filtering:
 *   - Template  (nullable workspaceId — global templates have workspaceId = null)
 *   - AgentChannel (access via agentId join)
 *   - Message (access via conversationId join)
 *   - Workspace (id IS the workspace — query by id directly)
 */
export function wsDb(workspaceId: string) {
  return db.$extends({
    query: {
      $allModels: {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        async $allOperations(params: any) {
          const { model, operation, args, query } = params as {
            model: string;
            operation: string;
            args: AnyArgs;
            query: QueryFn;
          };

          if (!WORKSPACE_SCOPED_MODELS.has(model)) {
            return query(args);
          }

          const a: AnyArgs = { ...args };

          if (READ_OPS.has(operation)) {
            a.where = { ...(a.where as AnyArgs | undefined), workspaceId };
          } else if (operation === "create") {
            a.data = { ...(a.data as AnyArgs | undefined), workspaceId };
          } else if (
            operation === "createMany" ||
            operation === "createManyAndReturn"
          ) {
            if (Array.isArray(a.data)) {
              a.data = (a.data as AnyArgs[]).map((row) => ({
                ...row,
                workspaceId,
              }));
            }
          } else if (MUTATION_OPS.has(operation)) {
            a.where = { ...(a.where as AnyArgs | undefined), workspaceId };
          }

          return query(a);
        },
      },
    },
  });
}

export type WorkspacePrismaClient = ReturnType<typeof wsDb>;
