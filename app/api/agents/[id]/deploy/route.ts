import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";
import { provisionVapiAssistant } from "@/lib/voice/provision";
import { TemplateSpecSchema, BusinessIdentitySchema } from "@/lib/templates/spec";
import { resolveBlocksForTemplate } from "@/lib/templates/blocks";
import { logger } from "@/lib/monitoring/logger";

/**
 * Deploys an agent — provisions or updates its Vapi assistant.
 * POST /api/agents/[id]/deploy
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: agentId } = await params;

  const agent = await db.agent.findUnique({
    where: { id: agentId },
    include: {
      template: true,
      workspace: true,
      channels: true,
    },
  });

  if (!agent) return NextResponse.json({ error: "Agent not found" }, { status: 404 });

  const access = await assertWorkspaceAccess(userId, agent.workspaceId);
  if (!access) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // Validate the template spec + overrides
  const spec = TemplateSpecSchema.parse(agent.template.specJson);
  const identity = BusinessIdentitySchema.parse({
    businessName: agent.workspace.name,
    fields: agent.overridesJson as Record<string, unknown>,
  });

  // Resolve prompt blocks from disk. Throws if the spec references a missing block.
  let templateBlocks: Record<string, string>;
  try {
    templateBlocks = resolveBlocksForTemplate(spec.systemPromptBlocks);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Block resolution failed";
    logger.error("agent.deploy.blocks_missing", { agentId, error: message });
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const webhookUrl = `${baseUrl}/api/webhooks/vapi`;

  // Check for an existing Vapi assistant channel
  const existingChannel = agent.channels.find((c) => c.kind === "VOICE");

  try {
    const assistant = await provisionVapiAssistant({
      agentName: agent.name,
      templateBlocks,
      spec,
      identity,
      webhookUrl,
      existingAssistantId: existingChannel?.providerRef,
    });

    if (existingChannel) {
      await db.agentChannel.update({
        where: { id: existingChannel.id },
        data: { providerRef: assistant.id },
      });
    } else {
      await db.agentChannel.create({
        data: {
          agentId: agent.id,
          kind: "VOICE",
          providerRef: assistant.id,
          configJson: { provider: "vapi" } as object,
        },
      });
    }

    await db.agent.update({
      where: { id: agent.id },
      data: { status: "ACTIVE" },
    });

    logger.info("agent.deployed", {
      agentId: agent.id,
      workspaceId: agent.workspaceId,
      vapiAssistantId: assistant.id,
    });

    return NextResponse.json({
      success: true,
      assistantId: assistant.id,
      webhookUrl,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown deploy error";
    logger.error("agent.deploy.failed", { agentId, error: message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
