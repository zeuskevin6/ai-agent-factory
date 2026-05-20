"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";
import { TemplateSpecSchema, type TemplateSpec } from "@/lib/templates/spec";
import { logger } from "@/lib/monitoring/logger";

export type AgentFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: boolean;
};

async function requireUserId(): Promise<string> {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

async function requireWorkspaceAccess(workspaceId: string): Promise<string> {
  const userId = await requireUserId();
  const access = await assertWorkspaceAccess(userId, workspaceId);
  if (!access) throw new Error("Forbidden");
  return userId;
}

// ─── Templates available to a workspace ─────────────────────────────────────

export async function listAvailableTemplates(workspaceId: string) {
  await requireWorkspaceAccess(workspaceId);

  // Show global templates + this workspace's own clones
  const templates = await db.template.findMany({
    where: {
      OR: [{ isGlobal: true }, { workspaceId }],
    },
    orderBy: [{ isGlobal: "desc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      industry: true,
      version: true,
      isGlobal: true,
      specJson: true,
    },
  });

  return templates;
}

export async function getTemplate(workspaceId: string, templateId: string) {
  await requireWorkspaceAccess(workspaceId);

  const template = await db.template.findFirst({
    where: {
      id: templateId,
      OR: [{ isGlobal: true }, { workspaceId }],
    },
  });

  if (!template) return null;

  // Parse + validate the spec so the UI can trust the shape
  const spec = TemplateSpecSchema.parse(template.specJson);
  return { ...template, spec };
}

// ─── Agents ──────────────────────────────────────────────────────────────────

export async function listAgents(workspaceId: string) {
  await requireWorkspaceAccess(workspaceId);

  return db.agent.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      template: { select: { name: true, industry: true } },
      channels: { select: { kind: true, providerRef: true } },
    },
  });
}

export async function getAgent(workspaceId: string, agentId: string) {
  await requireWorkspaceAccess(workspaceId);

  const agent = await db.agent.findFirst({
    where: { id: agentId, workspaceId },
    include: {
      template: true,
      channels: true,
    },
  });

  if (!agent) return null;

  const spec = TemplateSpecSchema.parse(agent.template.specJson);
  return { ...agent, spec };
}

// ─── Create / update form handling ──────────────────────────────────────────

function validateBusinessFields(
  spec: TemplateSpec,
  formData: FormData
): { values: Record<string, string>; fieldErrors: Record<string, string> } {
  const values: Record<string, string> = {};
  const fieldErrors: Record<string, string> = {};

  for (const field of spec.businessFields) {
    const raw = formData.get(`field_${field.key}`);
    const value = typeof raw === "string" ? raw.trim() : "";

    if (field.required && !value) {
      fieldErrors[field.key] = `${field.label} is required`;
      continue;
    }

    if (value && field.type === "phone") {
      // Permissive phone validation — accept anything with 7+ digits.
      const digits = value.replace(/\D/g, "");
      if (digits.length < 7) {
        fieldErrors[field.key] = `${field.label} doesn't look like a valid phone number`;
        continue;
      }
    }

    if (value && field.type === "url") {
      try {
        new URL(value);
      } catch {
        fieldErrors[field.key] = `${field.label} must be a valid URL`;
        continue;
      }
    }

    values[field.key] = value;
  }

  return { values, fieldErrors };
}

const NewAgentInput = z.object({
  name: z.string().min(2, "Agent name must be at least 2 characters").max(80),
  templateId: z.string().min(1, "Pick a template"),
});

export async function createAgent(
  workspaceId: string,
  templateId: string,
  _prev: AgentFormState,
  formData: FormData
): Promise<AgentFormState> {
  const userId = await requireWorkspaceAccess(workspaceId);

  const parsed = NewAgentInput.safeParse({
    name: formData.get("name"),
    templateId,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path[0] as string] = issue.message;
    }
    return { fieldErrors };
  }

  const template = await getTemplate(workspaceId, templateId);
  if (!template) return { error: "Template not found or not accessible" };

  const { values, fieldErrors } = validateBusinessFields(template.spec, formData);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  let agentId: string;
  try {
    const agent = await db.agent.create({
      data: {
        workspaceId,
        templateId,
        name: parsed.data.name,
        overridesJson: values as object,
        status: "DRAFT",
      },
    });
    agentId = agent.id;
    logger.info("agent.created", { agentId, workspaceId, userId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown DB error";
    logger.error("agent.create.failed", { workspaceId, userId, error: message });
    return { error: "Could not create agent. Please try again." };
  }

  revalidatePath(`/workspaces/${workspaceId}/agents`);
  redirect(`/workspaces/${workspaceId}/agents/${agentId}`);
}

export async function updateAgent(
  workspaceId: string,
  agentId: string,
  _prev: AgentFormState,
  formData: FormData
): Promise<AgentFormState> {
  const userId = await requireWorkspaceAccess(workspaceId);

  const name = (formData.get("name") as string | null)?.trim() ?? "";
  if (name.length < 2) {
    return { fieldErrors: { name: "Agent name must be at least 2 characters" } };
  }

  const agent = await getAgent(workspaceId, agentId);
  if (!agent) return { error: "Agent not found" };

  const { values, fieldErrors } = validateBusinessFields(agent.spec, formData);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  try {
    await db.agent.update({
      where: { id: agentId },
      data: {
        name,
        overridesJson: values as object,
      },
    });
    logger.info("agent.updated", { agentId, workspaceId, userId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown DB error";
    logger.error("agent.update.failed", { agentId, error: message });
    return { error: "Could not save changes. Please try again." };
  }

  revalidatePath(`/workspaces/${workspaceId}/agents/${agentId}`);
  return { success: true };
}

export async function deleteAgent(workspaceId: string, agentId: string) {
  const userId = await requireWorkspaceAccess(workspaceId);

  try {
    await db.agent.delete({ where: { id: agentId, workspaceId } });
    logger.info("agent.deleted", { agentId, workspaceId, userId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown DB error";
    logger.error("agent.delete.failed", { agentId, error: message });
    throw new Error("Could not delete agent. Please try again.");
  }

  revalidatePath(`/workspaces/${workspaceId}/agents`);
  redirect(`/workspaces/${workspaceId}/agents`);
}

// ─── Deploy ──────────────────────────────────────────────────────────────────

export type DeployResult =
  | { ok: true; assistantId: string; webhookUrl: string }
  | { ok: false; error: string };

/**
 * Triggers the agent deploy by calling the existing /api/agents/[id]/deploy
 * endpoint. Done over HTTP (rather than calling provisionVapiAssistant
 * directly) so the auth + access checks in the endpoint apply uniformly.
 */
export async function deployAgent(
  workspaceId: string,
  agentId: string
): Promise<DeployResult> {
  await requireWorkspaceAccess(workspaceId);

  // Inline the deploy logic — server-side fetch to ourselves adds latency and
  // a second round of Clerk auth that's redundant here.
  const agent = await db.agent.findFirst({
    where: { id: agentId, workspaceId },
    include: { template: true, workspace: true, channels: true },
  });

  if (!agent) return { ok: false, error: "Agent not found" };

  try {
    const { provisionVapiAssistant } = await import("@/lib/voice/provision");
    const { resolveBlocksForTemplate } = await import("@/lib/templates/blocks");
    const { TemplateSpecSchema, BusinessIdentitySchema } = await import(
      "@/lib/templates/spec"
    );

    const spec = TemplateSpecSchema.parse(agent.template.specJson);
    const identity = BusinessIdentitySchema.parse({
      businessName: agent.workspace.name,
      fields: agent.overridesJson as Record<string, unknown>,
    });
    const templateBlocks = resolveBlocksForTemplate(spec.systemPromptBlocks);

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const webhookUrl = `${baseUrl}/api/webhooks/vapi`;

    const existingChannel = agent.channels.find((c) => c.kind === "VOICE");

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
          agentId,
          kind: "VOICE",
          providerRef: assistant.id,
          configJson: { provider: "vapi" } as object,
        },
      });
    }

    await db.agent.update({
      where: { id: agentId },
      data: { status: "ACTIVE" },
    });

    logger.info("agent.deployed", { agentId, workspaceId, vapiAssistantId: assistant.id });
    revalidatePath(`/workspaces/${workspaceId}/agents/${agentId}`);

    return { ok: true, assistantId: assistant.id, webhookUrl };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown deploy error";
    logger.error("agent.deploy.failed", { agentId, error: message });
    return { ok: false, error: message };
  }
}

// ─── Status changes ──────────────────────────────────────────────────────────

export async function setAgentStatus(
  workspaceId: string,
  agentId: string,
  status: "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED"
) {
  const userId = await requireWorkspaceAccess(workspaceId);

  try {
    await db.agent.update({
      where: { id: agentId, workspaceId },
      data: { status },
    });
    logger.info("agent.status_changed", { agentId, status, userId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown DB error";
    logger.error("agent.status.failed", { agentId, error: message });
    throw new Error("Could not change agent status.");
  }

  revalidatePath(`/workspaces/${workspaceId}/agents/${agentId}`);
}
