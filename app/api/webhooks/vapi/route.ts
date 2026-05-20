import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { rateLimit } from "@/lib/middleware/rate-limit";
import { logger } from "@/lib/monitoring/logger";
import { TOOL_HANDLERS, isKnownTool } from "@/lib/voice/tools/handlers";
import { db } from "@/lib/db";
import { dispatchWorkflowEvent } from "@/lib/workflows/dispatcher";
import { fireTrigger } from "@/lib/automations/runner";
import { upsertCustomerByContact } from "@/lib/customers/upsert";

function verifyVapiSignature(body: string, signature: string): boolean {
  const secret = process.env.VAPI_WEBHOOK_SECRET;

  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      logger.error("VAPI_WEBHOOK_SECRET is not set — rejecting all Vapi requests");
      return false;
    }
    return true;
  }

  const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature, "hex"),
      Buffer.from(expected, "hex")
    );
  } catch {
    return false;
  }
}

/**
 * Resolves the Agent + Workspace from a Vapi assistantId.
 * Vapi stores its assistant id in agent_channels.providerRef where kind=VOICE.
 */
async function resolveAgentByAssistantId(assistantId: string) {
  const channel = await db.agentChannel.findFirst({
    where: { kind: "VOICE", providerRef: assistantId },
    include: {
      agent: { include: { workspace: true } },
    },
  });
  return channel?.agent ?? null;
}

export async function POST(req: NextRequest) {
  const limited = await rateLimit(req, { prefix: "vapi", maxRequests: 200, windowSec: 60 });
  if (limited) return limited;

  const rawBody = await req.text();
  const signature = req.headers.get("x-vapi-signature") ?? "";

  if (!verifyVapiSignature(rawBody, signature)) {
    logger.warn("Vapi webhook: invalid signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: Record<string, unknown>;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Vapi nests the actual event under "message"
  const message = (event.message ?? event) as Record<string, unknown>;
  const type = message.type as string;
  const assistantId =
    ((message.call as Record<string, unknown> | undefined)?.assistantId as string | undefined) ??
    (message.assistantId as string | undefined);

  logger.info("vapi.event", { type, assistantId });

  if (!assistantId) {
    return NextResponse.json({ error: "Missing assistantId" }, { status: 400 });
  }

  const agent = await resolveAgentByAssistantId(assistantId);
  if (!agent) {
    logger.warn("vapi.event.unknown_assistant", { assistantId });
    return NextResponse.json({ error: "Unknown assistant" }, { status: 404 });
  }

  const ctxBase = {
    workspaceId: agent.workspaceId,
    agentId: agent.id,
    channel: "VOICE" as const,
    n8nWebhookUrl: agent.workspace.n8nWebhookUrl,
  };

  // ─── Tool call routing ────────────────────────────────────────────────
  if (type === "tool-calls" || type === "function-call") {
    const toolCalls =
      ((message.toolCalls ?? message.functionCalls) as Array<{
        id: string;
        function: { name: string; arguments: string | Record<string, unknown> };
      }>) ?? [];

    const results = await Promise.all(
      toolCalls.map(async (tc) => {
        const name = tc.function.name;
        const args =
          typeof tc.function.arguments === "string"
            ? JSON.parse(tc.function.arguments)
            : tc.function.arguments;

        if (!isKnownTool(name)) {
          return { toolCallId: tc.id, error: `Unknown tool: ${name}` };
        }

        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const handler = TOOL_HANDLERS[name] as any;
          const r = await handler(args, ctxBase);
          return { toolCallId: tc.id, result: r.result };
        } catch (err) {
          logger.error("tool.handler.failed", {
            tool: name,
            error: err instanceof Error ? err.message : "unknown",
          });
          return {
            toolCallId: tc.id,
            error: "Tool execution failed",
          };
        }
      })
    );

    return NextResponse.json({ results });
  }

  // ─── End-of-call: persist transcript + summary, fire workflow event ───
  if (type === "end-of-call-report") {
    const call = message.call as Record<string, unknown> | undefined;
    const transcript = message.transcript as string | undefined;
    const summary = message.summary as string | undefined;
    const durationSec = (message.durationSeconds as number) ?? 0;
    const externalId = call?.id as string | undefined;

    // Identify the caller and build cross-channel customer memory
    const callerPhone =
      (call?.customer as Record<string, unknown> | undefined)?.number as string | undefined;
    const customer = callerPhone
      ? await upsertCustomerByContact({ workspaceId: agent.workspaceId, phone: callerPhone })
      : null;

    let conversationId: string | undefined;
    if (externalId) {
      const conv = await db.conversation.create({
        data: {
          workspaceId: agent.workspaceId,
          agentId: agent.id,
          customerId: customer?.id ?? null,
          channel: "VOICE",
          externalId,
          startedAt: new Date(Date.now() - durationSec * 1000),
          endedAt: new Date(),
          summary: summary ?? null,
          metadata: { transcript, durationSec } as object,
        },
      });
      conversationId = conv.id;
    }

    const eventPayload = {
      workspaceId: agent.workspaceId,
      agentId: agent.id,
      conversationId,
      timestamp: new Date().toISOString(),
      data: { externalId, summary, durationSec },
      customer: customer ? { id: customer.id, name: customer.name, phone: customer.phone } : null,
      conversation: { summary, durationSec, outcome: null },
      agent: { id: agent.id, name: agent.name },
    };

    // Fire-and-forget: Vapi expects a fast 200. Slow n8n / Slack / SMS calls
    // must not block the webhook response or Vapi will retry & we'll get dupes.
    // The runner persists results to automation_runs for audit, so loss is bounded.
    void Promise.allSettled([
      dispatchWorkflowEvent("call.ended", eventPayload, ctxBase.n8nWebhookUrl),
      fireTrigger("CALL_ENDED", agent.workspaceId, eventPayload),
      fireTrigger("CONVERSATION_ENDED", agent.workspaceId, eventPayload),
    ]).catch((err) => {
      logger.error("vapi.post_call.dispatch_failed", {
        error: err instanceof Error ? err.message : "unknown",
      });
    });

    return NextResponse.json({ received: true });
  }

  // Other event types (status, transcript chunks) — log but do nothing
  return NextResponse.json({ received: true });
}
