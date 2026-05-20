import { searchKnowledge, formatHitsForLLM } from "@/lib/kb/search";
import { dispatchWorkflowEvent } from "@/lib/workflows/dispatcher";
import { wsDb } from "@/lib/tenancy/prisma-workspace";
import { recordToolCall } from "@/lib/monitoring/metrics";
import { logger } from "@/lib/monitoring/logger";

/**
 * Tool webhook handlers — shared between voice (Vapi) and chat (WhatsApp).
 *
 * Each handler receives the parsed arguments + the workspace context and
 * returns a JSON-serializable result. Vapi expects a `result` string;
 * WhatsApp converts the result to natural language.
 */

export interface ToolContext {
  workspaceId: string;
  agentId: string;
  conversationId?: string;
  channel: "VOICE" | "WHATSAPP";
  n8nWebhookUrl: string | null;
}

export interface ToolResult {
  result: string;
  data?: Record<string, unknown>;
}

// ─── search_knowledge ───────────────────────────────────────────────────────

export async function handleSearchKnowledge(
  args: { query: string },
  ctx: ToolContext
): Promise<ToolResult> {
  const start = Date.now();
  const { hits } = await searchKnowledge({
    workspaceId: ctx.workspaceId,
    query: args.query,
  });

  recordToolCall({
    workspaceId: ctx.workspaceId,
    toolName: "search_knowledge",
    success: hits.length > 0,
    elapsedMs: Date.now() - start,
    metadata: { hitCount: hits.length, kbMiss: hits.length === 0 },
  });

  return {
    result: formatHitsForLLM(hits),
    data: { hitCount: hits.length, miss: hits.length === 0 },
  };
}

// ─── book_appointment ───────────────────────────────────────────────────────

export async function handleBookAppointment(
  args: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    serviceType: string;
    date: string;
    time: string;
    notes?: string;
  },
  ctx: ToolContext
): Promise<ToolResult> {
  const start = Date.now();

  // Persist the request (n8n handles actual calendar creation)
  const db = wsDb(ctx.workspaceId);
  const event = await db.workflowEvent.create({
    data: {
      workspaceId: ctx.workspaceId,
      type: "appointment.requested",
      payloadJson: args as unknown as object,
    },
  });

  // Fire-and-forget to n8n; failure is non-fatal (event row persists for retry)
  const dispatch = await dispatchWorkflowEvent(
    "appointment.requested",
    {
      workspaceId: ctx.workspaceId,
      agentId: ctx.agentId,
      conversationId: ctx.conversationId,
      timestamp: new Date().toISOString(),
      data: args as unknown as Record<string, unknown>,
    },
    ctx.n8nWebhookUrl
  );

  if (dispatch.delivered) {
    await db.workflowEvent.update({
      where: { id: event.id },
      data: { deliveredToN8nAt: new Date() },
    });
  } else {
    logger.warn("n8n booking dispatch failed; event persisted for retry", {
      eventId: event.id,
      error: dispatch.error,
    });
  }

  recordToolCall({
    workspaceId: ctx.workspaceId,
    toolName: "book_appointment",
    success: true,
    elapsedMs: Date.now() - start,
  });

  return {
    result: `Your appointment is requested for ${args.serviceType} on ${args.date} at ${args.time}. You'll receive a confirmation message shortly.`,
    data: { eventId: event.id, deliveredToN8n: dispatch.delivered },
  };
}

// ─── transfer_call (Warm Transfer with context package) ─────────────────────

export async function handleTransferCall(
  args: { reason: string; department?: "general" | "billing" | "emergency" | "manager" },
  ctx: ToolContext
): Promise<ToolResult> {
  const start = Date.now();
  const department = args.department ?? "general";

  // Persist + dispatch a warm-transfer event with context for the human agent
  const db = wsDb(ctx.workspaceId);
  const event = await db.workflowEvent.create({
    data: {
      workspaceId: ctx.workspaceId,
      type: "transfer.requested",
      payloadJson: { reason: args.reason, department, conversationId: ctx.conversationId },
    },
  });

  await dispatchWorkflowEvent(
    "transfer.requested",
    {
      workspaceId: ctx.workspaceId,
      agentId: ctx.agentId,
      conversationId: ctx.conversationId,
      timestamp: new Date().toISOString(),
      data: { reason: args.reason, department, eventId: event.id },
    },
    ctx.n8nWebhookUrl
  );

  recordToolCall({
    workspaceId: ctx.workspaceId,
    toolName: "transfer_call",
    success: true,
    elapsedMs: Date.now() - start,
    metadata: { department },
  });

  return {
    result: `I'm transferring you now. Please hold while I connect you to ${department}.`,
    data: { eventId: event.id, department },
  };
}

// ─── capture_lead ───────────────────────────────────────────────────────────

export async function handleCaptureLead(
  args: { name: string; phone: string; email?: string; interest?: string; notes?: string },
  ctx: ToolContext
): Promise<ToolResult> {
  const start = Date.now();
  const db = wsDb(ctx.workspaceId);
  const event = await db.workflowEvent.create({
    data: {
      workspaceId: ctx.workspaceId,
      type: "lead.captured",
      payloadJson: args as unknown as object,
    },
  });

  await dispatchWorkflowEvent(
    "lead.captured",
    {
      workspaceId: ctx.workspaceId,
      agentId: ctx.agentId,
      conversationId: ctx.conversationId,
      timestamp: new Date().toISOString(),
      data: args as unknown as Record<string, unknown>,
    },
    ctx.n8nWebhookUrl
  );

  recordToolCall({
    workspaceId: ctx.workspaceId,
    toolName: "capture_lead",
    success: true,
    elapsedMs: Date.now() - start,
  });

  return {
    result: `Thanks ${args.name}, I've saved your details. Someone will be in touch soon.`,
    data: { eventId: event.id },
  };
}

// ─── Dispatch table ─────────────────────────────────────────────────────────

export const TOOL_HANDLERS = {
  search_knowledge: handleSearchKnowledge,
  book_appointment: handleBookAppointment,
  transfer_call: handleTransferCall,
  capture_lead: handleCaptureLead,
} as const;

export type ToolHandlerName = keyof typeof TOOL_HANDLERS;

export function isKnownTool(name: string): name is ToolHandlerName {
  return name in TOOL_HANDLERS;
}
