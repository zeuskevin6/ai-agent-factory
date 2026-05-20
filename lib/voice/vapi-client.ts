/**
 * Thin Vapi REST API client.
 * Docs: https://docs.vapi.ai/api-reference/assistants/create
 *
 * Defaults below come from production research (2024–2026):
 *   - Deepgram Nova-3 transcriber with explicit en-US (skips auto-detect)
 *   - 400ms endpointing (sweet spot between "robotic dead air" and "cut-off")
 *   - GPT-4o-mini default LLM (~400ms TTFT, low cost)
 *   - Temperature 0.3 (deterministic business behavior)
 *   - ElevenLabs Flash v2.5 default voice (~75ms time-to-first-audio)
 *   - Barge-in enabled (sub-100ms interrupt)
 *   - Background sound: "office" (masks pauses, feels human)
 */

const VAPI_BASE = "https://api.vapi.ai";

function authHeader() {
  const key = process.env.VAPI_API_KEY;
  if (!key) throw new Error("VAPI_API_KEY is not set");
  return { Authorization: `Bearer ${key}` };
}

async function vapiFetch<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown
): Promise<T> {
  const res = await fetch(`${VAPI_BASE}${path}`, {
    method,
    headers: {
      ...authHeader(),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Vapi ${method} ${path} failed: ${res.status} ${text}`);
  }

  return res.json() as Promise<T>;
}

// ─── Types ──────────────────────────────────────────────────────────────────

export interface VapiTool {
  type: "function";
  async?: boolean;
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
  server?: { url: string; secret?: string };
  messages?: Array<{
    type: "request-start" | "request-complete" | "request-failed";
    content: string;
  }>;
}

export interface VapiAssistantConfig {
  name: string;
  firstMessage: string;
  systemPrompt: string;
  tools: VapiTool[];
  webhookUrl: string;
  model?: "gpt-4o-mini" | "gpt-4o" | "claude-3-5-haiku-20241022";
  voiceProvider?: "11labs" | "cartesia";
  voiceId?: string;
  transcriberLanguage?: string; // e.g. "en-US"
  maxDurationSeconds?: number;
  endCallMessage?: string;
}

export interface VapiAssistant {
  id: string;
  name: string;
  createdAt: string;
}

// ─── Assistant operations ───────────────────────────────────────────────────

/**
 * Builds a research-backed Vapi assistant payload from a high-level config.
 * Keeps the platform code clean of Vapi-specific JSON gymnastics.
 */
export function buildAssistantPayload(c: VapiAssistantConfig) {
  const model = c.model ?? "gpt-4o-mini";
  const voiceProvider = c.voiceProvider ?? "11labs";
  const voiceId = c.voiceId ?? "21m00Tcm4TlvDq8ikWAM"; // ElevenLabs "Rachel"
  const language = c.transcriberLanguage ?? "en-US";

  return {
    name: c.name,
    firstMessage: c.firstMessage,
    firstMessageMode: "assistant-speaks-first",

    // STT — Deepgram Nova-3 with explicit language (skips auto-detect)
    transcriber: {
      provider: "deepgram",
      model: "nova-3",
      language,
      smartFormat: true,
      keywords: [], // populated per-agent from template
    },

    // LLM — temperature 0.3 for deterministic business behavior
    model: {
      provider: model.startsWith("claude") ? "anthropic" : "openai",
      model,
      temperature: 0.3,
      maxTokens: 250,
      messages: [{ role: "system", content: c.systemPrompt }],
      tools: c.tools.map((t) => ({
        type: t.type,
        async: t.async ?? false,
        function: t.function,
        server: { url: c.webhookUrl },
        // "request-start" filler bridges the user-perceived gap during tool calls
        messages: t.messages ?? [
          {
            type: "request-start",
            content: "One moment, let me check that for you.",
          },
        ],
      })),
    },

    // TTS — ElevenLabs Flash v2.5 (~75ms TTFB) or Cartesia Sonic (40–95ms)
    voice: {
      provider: voiceProvider,
      voiceId,
      model: voiceProvider === "11labs" ? "eleven_flash_v2_5" : "sonic-english",
      stability: 0.5,
      similarityBoost: 0.75,
      optimizeStreamingLatency: 4,
    },

    // Endpointing — 400ms (research: 300–500ms is the sweet spot)
    startSpeakingPlan: {
      waitSeconds: 0.4,
      smartEndpointingEnabled: true,
    },

    // Barge-in — interrupt cleanly when user starts speaking
    stopSpeakingPlan: {
      numWords: 2,
      voiceSeconds: 0.2,
      backoffSeconds: 1.0,
    },

    // Ambient sound masks brief silences, feels more human
    backgroundSound: "office",

    // Safety net for runaway calls
    maxDurationSeconds: c.maxDurationSeconds ?? 600,
    endCallMessage:
      c.endCallMessage ?? "Thank you for calling. Have a great day.",
    endCallPhrases: ["goodbye", "bye", "talk to you later"],

    // Webhook destination for tool calls + server events
    serverUrl: c.webhookUrl,
    serverUrlSecret: process.env.VAPI_WEBHOOK_SECRET,

    // Server messages we care about
    serverMessages: [
      "end-of-call-report",
      "function-call",
      "hang",
      "speech-update",
      "status-update",
      "transcript",
      "tool-calls",
    ],

    // Recording is required for the operator dashboard "conversation viewer"
    recordingEnabled: true,
    silenceTimeoutSeconds: 30,
    responseDelaySeconds: 0,
    llmRequestDelaySeconds: 0,
    numWordsToInterruptAssistant: 2,
  };
}

export async function createAssistant(
  c: VapiAssistantConfig
): Promise<VapiAssistant> {
  const payload = buildAssistantPayload(c);
  return vapiFetch<VapiAssistant>("POST", "/assistant", payload);
}

export async function updateAssistant(
  id: string,
  c: VapiAssistantConfig
): Promise<VapiAssistant> {
  const payload = buildAssistantPayload(c);
  return vapiFetch<VapiAssistant>("PATCH", `/assistant/${id}`, payload);
}

export async function deleteAssistant(id: string): Promise<void> {
  await vapiFetch("DELETE", `/assistant/${id}`);
}

// ─── Phone numbers ──────────────────────────────────────────────────────────

export interface VapiPhoneNumber {
  id: string;
  number: string;
  assistantId?: string;
}

export async function attachPhoneNumber(
  phoneNumberId: string,
  assistantId: string
): Promise<VapiPhoneNumber> {
  return vapiFetch<VapiPhoneNumber>("PATCH", `/phone-number/${phoneNumberId}`, {
    assistantId,
  });
}

export async function listPhoneNumbers(): Promise<VapiPhoneNumber[]> {
  return vapiFetch<VapiPhoneNumber[]>("GET", "/phone-number");
}

// ─── Outbound calls (for proactive re-engagement workflows) ─────────────────

export interface OutboundCallRequest {
  phoneNumberId: string;
  assistantId: string;
  customer: { number: string; name?: string };
  metadata?: Record<string, unknown>;
}

export async function placeOutboundCall(req: OutboundCallRequest) {
  return vapiFetch("POST", "/call", req);
}
