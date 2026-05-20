"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";
import { AUTOMATION_TEMPLATES, getTemplate } from "./templates";
import { AUTOMATION_TRIGGERS, ActionsSchema, type ActionStep } from "./types";

const TriggerEnum = z.enum(AUTOMATION_TRIGGERS);

async function requireAccess(workspaceId: string) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  const access = await assertWorkspaceAccess(userId, workspaceId);
  if (!access) throw new Error("Forbidden");
  return userId;
}

export async function listAutomations(workspaceId: string) {
  await requireAccess(workspaceId);
  return db.automation.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { runs: true } },
      runs: {
        orderBy: { ranAt: "desc" },
        take: 1,
        select: { status: true, ranAt: true },
      },
    },
  });
}

export async function getAutomation(workspaceId: string, automationId: string) {
  await requireAccess(workspaceId);
  return db.automation.findFirst({
    where: { id: automationId, workspaceId },
    include: {
      _count: { select: { runs: true } },
      runs: {
        orderBy: { ranAt: "desc" },
        take: 20,
        select: {
          id: true,
          status: true,
          ranAt: true,
          durationMs: true,
          error: true,
          stepResults: true,
        },
      },
    },
  });
}

export async function createAutomationFromTemplate(
  workspaceId: string,
  templateKey: string
) {
  await requireAccess(workspaceId);
  const tpl = getTemplate(templateKey);
  if (!tpl) throw new Error("Unknown template");

  // Templates are already typed but parse defensively in case someone edits them by hand.
  const triggerType = TriggerEnum.parse(tpl.trigger);
  const actions = ActionsSchema.parse(tpl.actions);

  const automation = await db.automation.create({
    data: {
      workspaceId,
      name: tpl.name,
      description: tpl.description,
      triggerType,
      actions: actions as unknown as object,
      status: "DRAFT",
      templateKey,
    },
  });

  revalidatePath(`/workspaces/${workspaceId}/automations`);
  return automation;
}

export async function createAutomation(
  workspaceId: string,
  data: {
    name: string;
    description?: string;
    triggerType: string;
    actions: ActionStep[];
  }
) {
  await requireAccess(workspaceId);
  // Validate inputs so a typo never lands in the database as a permanently dead trigger.
  const triggerType = TriggerEnum.parse(data.triggerType);
  const actions = ActionsSchema.parse(data.actions);

  const automation = await db.automation.create({
    data: {
      workspaceId,
      name: data.name,
      description: data.description ?? null,
      triggerType,
      actions: actions as unknown as object,
      status: "DRAFT",
    },
  });
  revalidatePath(`/workspaces/${workspaceId}/automations`);
  return automation;
}

export async function updateAutomation(
  workspaceId: string,
  automationId: string,
  data: {
    name?: string;
    description?: string;
    actions?: ActionStep[];
    triggerConfig?: Record<string, unknown>;
  }
) {
  await requireAccess(workspaceId);
  const validatedActions = data.actions ? ActionsSchema.parse(data.actions) : undefined;

  const automation = await db.automation.update({
    where: { id: automationId, workspaceId },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(validatedActions !== undefined && { actions: validatedActions as unknown as object }),
      ...(data.triggerConfig !== undefined && { triggerConfig: data.triggerConfig as object }),
    },
  });
  revalidatePath(`/workspaces/${workspaceId}/automations`);
  return automation;
}

export async function setAutomationStatus(
  workspaceId: string,
  automationId: string,
  status: "DRAFT" | "ACTIVE" | "PAUSED"
) {
  await requireAccess(workspaceId);
  const automation = await db.automation.update({
    where: { id: automationId, workspaceId },
    data: { status },
  });
  revalidatePath(`/workspaces/${workspaceId}/automations`);
  return automation;
}

export async function deleteAutomation(workspaceId: string, automationId: string) {
  await requireAccess(workspaceId);
  await db.automation.delete({ where: { id: automationId, workspaceId } });
  revalidatePath(`/workspaces/${workspaceId}/automations`);
}

export { AUTOMATION_TEMPLATES };
