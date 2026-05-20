import { db } from "@/lib/db";
import { logger } from "@/lib/monitoring/logger";
import { dispatchWorkflowEvent } from "@/lib/workflows/dispatcher";
import { AUTOMATION_TRIGGERS, type ActionStep } from "./types";
import type { AutomationTrigger, AutomationRunStatus } from "@prisma/client";

type RunContext = {
  workspaceId: string;
  workspace: { n8nWebhookUrl: string | null };
  customer?: Record<string, unknown> | null;
  conversation?: Record<string, unknown> | null;
  agent?: Record<string, unknown> | null;
  data: Record<string, unknown>;
};

const TEMPLATE_PATTERN = /\{\{\s*([\w.]+)\s*\}\}/g;

// Tracks template paths that were referenced but had no value in the context.
// Step handlers inspect this to fail loudly instead of sending blank SMS/email.
type ResolveResult = { value: unknown; missing: string[] };

function resolveTemplate(input: unknown, ctx: RunContext, missing: string[] = []): ResolveResult {
  if (typeof input === "string") {
    const out = input.replace(TEMPLATE_PATTERN, (_, path: string) => {
      const value = lookup(path, ctx);
      if (value == null || value === "") {
        missing.push(path);
        return "";
      }
      return String(value);
    });
    return { value: out, missing };
  }
  if (Array.isArray(input)) {
    const arr = input.map((v) => resolveTemplate(v, ctx, missing).value);
    return { value: arr, missing };
  }
  if (input && typeof input === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input)) out[k] = resolveTemplate(v, ctx, missing).value;
    return { value: out, missing };
  }
  return { value: input, missing };
}

function lookup(path: string, ctx: RunContext): unknown {
  const parts = path.split(".");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let cur: any = ctx;
  for (const p of parts) {
    if (cur == null) return undefined;
    cur = cur[p];
  }
  return cur;
}

// Action types where any missing template variable should fail the step,
// because sending an empty SMS/email/HTTP body is worse than skipping.
const STRICT_VAR_ACTIONS = new Set([
  "SEND_SMS",
  "SEND_EMAIL",
  "SEND_WHATSAPP",
  "SLACK_NOTIFY",
  "GOOGLE_SHEETS_APPEND",
  "CRM_UPSERT",
  "CALENDAR_BOOK",
]);

export type StepResult = {
  type: string;
  ok: boolean;
  output?: unknown;
  error?: string;
  skipped?: boolean;
};

async function runStep(
  step: ActionStep,
  ctx: RunContext
): Promise<StepResult> {
  const { value: configResolved, missing } = resolveTemplate(step.config, ctx);
  const config = configResolved as Record<string, unknown>;

  // Strict actions fail loudly if their template vars are missing — sending an
  // empty SMS or hitting Slack with "{text:''}" is worse than skipping.
  if (missing.length > 0 && STRICT_VAR_ACTIONS.has(step.type)) {
    return {
      type: step.type,
      ok: false,
      error: `Missing template variables: ${missing.join(", ")}`,
    };
  }

  try {
    switch (step.type) {
      case "HTTP_REQUEST":
      case "SLACK_NOTIFY":
      case "CRM_UPSERT": {
        const url =
          (config.webhookUrl as string) ?? (config.url as string) ?? "";
        if (!url) {
          return { type: step.type, ok: false, skipped: true, error: "No URL configured" };
        }
        const body =
          step.type === "SLACK_NOTIFY"
            ? { text: config.message ?? "" }
            : config;
        const res = await fetch(url, {
          method: (config.method as string) ?? "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(10_000),
        });
        return {
          type: step.type,
          ok: res.ok,
          output: { status: res.status },
          error: res.ok ? undefined : `HTTP ${res.status}`,
        };
      }

      case "FORWARD_TO_N8N": {
        const result = await dispatchWorkflowEvent(
          "lead.captured",
          {
            workspaceId: ctx.workspaceId,
            timestamp: new Date().toISOString(),
            data: { stepConfig: config, ctxData: ctx.data },
          },
          ctx.workspace.n8nWebhookUrl
        );
        return {
          type: step.type,
          ok: result.delivered,
          error: result.error,
        };
      }

      case "TAG_CUSTOMER": {
        const customerId = ctx.customer?.id as string | undefined;
        const tag = config.tag as string;
        if (!customerId || !tag) {
          return { type: step.type, ok: false, skipped: true, error: "Missing customerId or tag" };
        }
        // Workspace-scoped lookup prevents cross-tenant tagging via crafted payload.
        const existing = await db.customer.findFirst({
          where: { id: customerId, workspaceId: ctx.workspaceId },
        });
        if (!existing) return { type: step.type, ok: false, error: "Customer not found in this workspace" };
        const tags = Array.from(new Set([...(existing.tags ?? []), tag]));
        await db.customer.update({
          where: { id: customerId },
          data: { tags },
        });
        return { type: step.type, ok: true, output: { tags } };
      }

      case "WAIT": {
        // True scheduling requires a queue (Upstash QStash / cron). Until that
        // ships, fail the step so downstream actions DON'T run immediately
        // (otherwise a "24h reminder" would fire right now — much worse than
        // failing visibly so the operator knows to wire the queue).
        return {
          type: step.type,
          ok: false,
          error: "WAIT requires the queue worker — wire Upstash QStash to enable timed steps",
        };
      }

      case "SEND_EMAIL":
      case "SEND_SMS":
      case "SEND_WHATSAPP":
      case "GOOGLE_SHEETS_APPEND":
      case "CALENDAR_BOOK": {
        // These ship to n8n by default — n8n owns the actual integration nodes.
        // Operator can replace with direct SDK calls (Resend/Twilio/etc) later.
        if (!ctx.workspace.n8nWebhookUrl) {
          return {
            type: step.type,
            ok: false,
            error: "No n8n webhook configured — set it in workspace settings to enable this action",
          };
        }
        const res = await fetch(ctx.workspace.n8nWebhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "automation.action",
            action: step.type,
            config,
            context: { customer: ctx.customer, conversation: ctx.conversation },
          }),
          signal: AbortSignal.timeout(10_000),
        });
        return {
          type: step.type,
          ok: res.ok,
          error: res.ok ? undefined : `n8n returned ${res.status}`,
        };
      }

      default:
        return { type: step.type, ok: false, error: `Unknown action: ${step.type}` };
    }
  } catch (err) {
    return {
      type: step.type,
      ok: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

/**
 * Runs all ACTIVE automations matching the given trigger type for the workspace.
 * Each run is persisted to automation_runs with step-by-step results.
 */
export async function fireTrigger(
  triggerType: string,
  workspaceId: string,
  payload: Record<string, unknown>
): Promise<void> {
  const workspace = await db.workspace.findUnique({
    where: { id: workspaceId },
    select: { id: true, n8nWebhookUrl: true },
  });
  if (!workspace) return;

  // Validate trigger string against the enum before querying; an unknown value
  // would silently return zero results and hide bugs in webhook callers.
  if (!(AUTOMATION_TRIGGERS as readonly string[]).includes(triggerType)) {
    logger.warn("automation.unknown_trigger", { triggerType, workspaceId });
    return;
  }

  const automations = await db.automation.findMany({
    where: {
      workspaceId,
      status: "ACTIVE",
      triggerType: triggerType as AutomationTrigger,
    },
  });

  if (automations.length === 0) return;

  // allSettled — one failing automation must not abort the others.
  await Promise.allSettled(
    automations.map(async (a) => {
      const start = Date.now();
      const ctx: RunContext = {
        workspaceId,
        workspace: { n8nWebhookUrl: workspace.n8nWebhookUrl },
        customer: payload.customer as Record<string, unknown> | undefined,
        conversation: payload.conversation as Record<string, unknown> | undefined,
        agent: payload.agent as Record<string, unknown> | undefined,
        data: payload,
      };

      const steps = (a.actions as unknown as ActionStep[]) ?? [];
      const stepResults: StepResult[] = [];
      let anyFailed = false;
      let allFailed = true;

      for (const step of steps) {
        const r = await runStep(step, ctx);
        stepResults.push(r);
        if (r.ok) allFailed = false;
        if (!r.ok && !r.skipped) anyFailed = true;
      }

      const status = allFailed
        ? "FAILED"
        : anyFailed
          ? "PARTIAL"
          : "SUCCESS";

      try {
        await db.automationRun.create({
          data: {
            automationId: a.id,
            workspaceId,
            triggerPayload: payload as object,
            status: status as AutomationRunStatus,
            stepResults: stepResults as unknown as object,
            durationMs: Date.now() - start,
          },
        });
      } catch (err) {
        logger.error("automation.run.persist_failed", {
          automationId: a.id,
          error: err instanceof Error ? err.message : "unknown",
        });
      }
    })
  );
}
