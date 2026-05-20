import { createAssistant, updateAssistant, type VapiTool } from "@/lib/voice/vapi-client";
import { TOOL_REGISTRY } from "@/lib/tools/registry";
import { assemblePrompt, type TemplateSpec, type BusinessIdentity } from "@/lib/templates/spec";
import { logger } from "@/lib/monitoring/logger";

/**
 * Provisions (or updates) a Vapi assistant for a given agent.
 *
 * This is the single function that turns a Template + Business Identity into
 * a real, working voice agent at Vapi. Called from the deploy endpoint.
 */
export async function provisionVapiAssistant(args: {
  agentName: string;
  templateBlocks: Record<string, string>;
  spec: TemplateSpec;
  identity: BusinessIdentity;
  webhookUrl: string;
  existingAssistantId?: string;
}) {
  const { systemPrompt, firstMessage, tools } = assemblePrompt(
    args.templateBlocks,
    args.spec,
    args.identity
  );

  if (!args.spec.voice) {
    throw new Error(
      `Template ${args.spec.industry} has no voice config — cannot provision Vapi assistant.`
    );
  }

  // Map our shared tool registry into Vapi's tool format.
  const vapiTools: VapiTool[] = tools
    .map((name) => TOOL_REGISTRY[name])
    .filter(Boolean)
    .map((t) => ({
      type: "function" as const,
      async: false,
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
      // "search_knowledge" and CRM lookups can be slow — show a filler
      messages:
        t.name === "search_knowledge" || t.name.includes("appointment")
          ? [
              {
                type: "request-start" as const,
                content: "One moment, let me check that for you.",
              },
            ]
          : undefined,
    }));

  const config = {
    name: args.agentName,
    firstMessage: firstMessage ?? "Hello, how can I help you today?",
    systemPrompt,
    tools: vapiTools,
    webhookUrl: args.webhookUrl,
    model: args.spec.llm?.model as
      | "gpt-4o-mini"
      | "gpt-4o"
      | "claude-3-5-haiku-20241022"
      | undefined,
    voiceProvider: args.spec.voice.provider === "vapi" ? "11labs" : undefined,
    voiceId: args.spec.voice.voiceId,
    transcriberLanguage: "en-US",
    maxDurationSeconds: args.spec.voice.maxCallDuration,
    endCallMessage: args.spec.voice.endCallMessage,
  } as const;

  if (args.existingAssistantId) {
    logger.info("Updating Vapi assistant", { assistantId: args.existingAssistantId });
    return updateAssistant(args.existingAssistantId, config);
  }

  logger.info("Creating new Vapi assistant", { name: args.agentName });
  return createAssistant(config);
}
