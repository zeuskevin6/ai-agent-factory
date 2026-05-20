import { z } from "zod";

// ─── Supported tool names (shared with voice + chat layers) ─────────────────

export const TOOL_NAMES = [
  "search_knowledge",
  "check_availability",
  "book_appointment",
  "reschedule_appointment",
  "cancel_appointment",
  "transfer_call",
  "capture_lead",
  "send_summary",
] as const;

export type ToolName = (typeof TOOL_NAMES)[number];

// ─── Voice configuration ─────────────────────────────────────────────────────

const VoiceConfigSchema = z.object({
  provider: z.literal("vapi"),
  // Optional — if omitted, the Vapi client falls back to its verified default
  // (ElevenLabs "Rachel", GUID 21m00Tcm4TlvDq8ikWAM). Override per-workspace
  // with a real ElevenLabs voice GUID from the ElevenLabs voice library.
  voiceId: z.string().min(1).optional(),
  firstMessage: z.string().min(1),
  endCallMessage: z.string().optional(),
  maxCallDuration: z.number().int().min(60).max(3600).default(600),
  backgroundSound: z.enum(["office", "none"]).default("office"),
});

// ─── Template spec ───────────────────────────────────────────────────────────

export const TemplateSpecSchema = z.object({
  // Metadata
  schemaVersion: z.literal("1.0"),
  industry: z.enum([
    "dental_clinic",
    "salon_spa",
    "law_firm",
    "real_estate",
    "medical_practice",
    "accounting_firm",
    "small_business",
    "other",
  ]),

  // Prompt building blocks (keys into the global prompt-block library)
  systemPromptBlocks: z.array(z.string()).min(1),

  // Voice channel config (optional — template may be chat-only)
  voice: VoiceConfigSchema.optional(),

  // Tools enabled for this template
  tools: z.array(z.enum(TOOL_NAMES)).min(1),

  // KB seed documents bundled with the template (filenames relative to /templates/kb/)
  kbSeed: z.array(z.string()).default([]),

  // Workflow event types this template emits to n8n
  workflowEvents: z
    .array(
      z.enum([
        "lead.captured",
        "appointment.requested",
        "appointment.confirmed",
        "appointment.rescheduled",
        "appointment.cancelled",
        "call.ended",
        "transfer.requested",
        "kb.updated",
      ])
    )
    .default([]),

  // Fields the onboarding form must collect for this template
  businessFields: z
    .array(
      z.object({
        key: z.string(),
        label: z.string(),
        type: z.enum(["text", "textarea", "time_range", "list", "phone", "url"]),
        required: z.boolean().default(true),
        placeholder: z.string().optional(),
      })
    )
    .min(1),

  // LLM config for this template (overrides global default)
  llm: z
    .object({
      provider: z.enum(["openai", "anthropic"]).default("openai"),
      model: z.string().default("gpt-4o"),
      temperature: z.number().min(0).max(1).default(0.3),
    })
    .optional(),
});

export type TemplateSpec = z.infer<typeof TemplateSpecSchema>;

// ─── Business identity (per-workspace override) ──────────────────────────────

export const BusinessIdentitySchema = z.object({
  businessName: z.string().min(1),
  // Additional fields are validated dynamically against template.businessFields
  fields: z.record(z.string(), z.unknown()),
});

export type BusinessIdentity = z.infer<typeof BusinessIdentitySchema>;

// ─── Assembled agent prompt context ─────────────────────────────────────────

export interface AssembledPrompt {
  systemPrompt: string;
  firstMessage?: string;
  tools: ToolName[];
}

/**
 * Assembles the final system prompt from template blocks + business identity.
 * This is deterministic: same inputs always produce same output.
 */
export function assemblePrompt(
  templateBlocks: Record<string, string>,
  spec: TemplateSpec,
  identity: BusinessIdentity
): AssembledPrompt {
  const blocks = spec.systemPromptBlocks
    .map((key) => templateBlocks[key] ?? "")
    .filter(Boolean);

  const identitySection = `
## Business Information
Name: ${identity.businessName}
${Object.entries(identity.fields)
  .map(([k, v]) => `${k}: ${v}`)
  .join("\n")}
`.trim();

  const systemPrompt = [...blocks, identitySection].join("\n\n");

  const firstMessage = spec.voice?.firstMessage.replace(
    /\{\{(\w+)\}\}/g,
    (_, key) => {
      // Explicit field wins; fall back to businessName for any unresolved key.
      const fieldValue = identity.fields[key];
      if (fieldValue !== undefined && fieldValue !== null) {
        return String(fieldValue);
      }
      return identity.businessName;
    }
  );

  return {
    systemPrompt,
    firstMessage,
    tools: spec.tools,
  };
}
