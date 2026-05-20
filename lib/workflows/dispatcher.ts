export type WorkflowEventType =
  | "lead.captured"
  | "appointment.requested"
  | "appointment.confirmed"
  | "appointment.rescheduled"
  | "appointment.cancelled"
  | "call.ended"
  | "transfer.requested"
  | "kb.updated";

export interface WorkflowEventPayload {
  workspaceId: string;
  agentId?: string;
  conversationId?: string;
  timestamp: string;
  data: Record<string, unknown>;
}

/**
 * Fires a typed workflow event to the workspace's configured n8n webhook URL.
 * n8n owns all downstream business logic: calendar sync, CRM, reminders, etc.
 *
 * Failures are non-fatal — the event is persisted in DB regardless.
 * A background job can retry failed deliveries from the workflow_events table.
 */
export async function dispatchWorkflowEvent(
  type: WorkflowEventType,
  payload: WorkflowEventPayload,
  n8nWebhookUrl: string | null
): Promise<{ delivered: boolean; error?: string }> {
  if (!n8nWebhookUrl) {
    return { delivered: false, error: "No n8n webhook configured for workspace" };
  }

  const secret = process.env.N8N_WEBHOOK_SECRET;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (secret) {
    headers["x-webhook-secret"] = secret;
  }

  try {
    const res = await fetch(n8nWebhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ type, ...payload }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return {
        delivered: false,
        error: `n8n responded with ${res.status}`,
      };
    }

    return { delivered: true };
  } catch (err) {
    return {
      delivered: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}
