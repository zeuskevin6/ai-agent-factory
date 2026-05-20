import type { ToolName } from "@/lib/templates/spec";

export interface ToolDefinition {
  name: ToolName;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema
  // Handler is registered separately per channel (voice vs chat)
}

/**
 * Single source of truth for all tool definitions.
 * Both Vapi (voice) and WhatsApp (chat) reference these.
 * Handlers live in lib/voice/tools/ and lib/chat/whatsapp/tools/.
 */
export const TOOL_REGISTRY: Record<ToolName, ToolDefinition> = {
  search_knowledge: {
    name: "search_knowledge",
    description:
      "Search the business knowledge base to answer customer questions. Use when the customer asks about services, pricing, policies, FAQs, or any business-specific information.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "The customer's question or topic to search for",
        },
      },
      required: ["query"],
    },
  },

  check_availability: {
    name: "check_availability",
    description:
      "Check available appointment slots for a given date or date range. Use before booking.",
    parameters: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Date to check in YYYY-MM-DD format, or 'today', 'tomorrow'",
        },
        serviceType: {
          type: "string",
          description: "Type of service or appointment (e.g. 'cleaning', 'consultation')",
        },
      },
      required: ["date"],
    },
  },

  book_appointment: {
    name: "book_appointment",
    description:
      "Book an appointment for the customer. Collect name, phone, service type, and preferred time before calling this.",
    parameters: {
      type: "object",
      properties: {
        customerName: { type: "string" },
        customerPhone: { type: "string" },
        customerEmail: { type: "string" },
        serviceType: { type: "string" },
        date: { type: "string", description: "YYYY-MM-DD" },
        time: { type: "string", description: "HH:MM in 24h format" },
        notes: { type: "string" },
      },
      required: ["customerName", "customerPhone", "serviceType", "date", "time"],
    },
  },

  reschedule_appointment: {
    name: "reschedule_appointment",
    description: "Reschedule an existing appointment to a new date/time.",
    parameters: {
      type: "object",
      properties: {
        appointmentId: { type: "string" },
        newDate: { type: "string", description: "YYYY-MM-DD" },
        newTime: { type: "string", description: "HH:MM in 24h format" },
        reason: { type: "string" },
      },
      required: ["appointmentId", "newDate", "newTime"],
    },
  },

  cancel_appointment: {
    name: "cancel_appointment",
    description: "Cancel an existing appointment.",
    parameters: {
      type: "object",
      properties: {
        appointmentId: { type: "string" },
        reason: { type: "string" },
      },
      required: ["appointmentId"],
    },
  },

  transfer_call: {
    name: "transfer_call",
    description:
      "Transfer the call to a human agent or specific department. Use for urgent matters, complaints, or when the customer explicitly asks to speak to a person.",
    parameters: {
      type: "object",
      properties: {
        reason: {
          type: "string",
          description: "Reason for transfer (shown to human agent)",
        },
        department: {
          type: "string",
          enum: ["general", "billing", "emergency", "manager"],
          default: "general",
        },
      },
      required: ["reason"],
    },
  },

  capture_lead: {
    name: "capture_lead",
    description:
      "Save customer contact info as a lead when they're interested but not ready to book.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string" },
        phone: { type: "string" },
        email: { type: "string" },
        interest: { type: "string", description: "What service they're interested in" },
        notes: { type: "string" },
      },
      required: ["name", "phone"],
    },
  },

  send_summary: {
    name: "send_summary",
    description:
      "Send a summary of the conversation (booking details, answers given) to the customer via WhatsApp or SMS.",
    parameters: {
      type: "object",
      properties: {
        recipientPhone: { type: "string" },
        summaryText: { type: "string" },
      },
      required: ["recipientPhone", "summaryText"],
    },
  },
};

export function getToolsForSpec(toolNames: ToolName[]): ToolDefinition[] {
  return toolNames.map((name) => TOOL_REGISTRY[name]).filter(Boolean);
}
