"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";
import { logger } from "@/lib/monitoring/logger";
import { INDUSTRIES, PLANS } from "./constants";

const WorkspaceInput = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(80),
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers, and hyphens only")
    .min(2, "Slug must be at least 2 characters")
    .max(48, "Slug too long")
    .or(z.literal(""))
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  industry: z.enum(INDUSTRIES),
  plan: z.enum(PLANS).default("FREE"),
  n8nWebhookUrl: z
    .string()
    .url("Must be a valid URL")
    .refine(
      (v) => v.startsWith("https://"),
      "Webhook URL must use https:// (n8n receives PII)"
    )
    .or(z.literal(""))
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
});

export type WorkspaceFormState = {
  error?: string;
  fieldErrors?: Partial<Record<keyof z.infer<typeof WorkspaceInput>, string>>;
  success?: boolean;
};

async function requireUserId(): Promise<string> {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

export async function listWorkspaces() {
  const userId = await requireUserId();

  return db.workspace.findMany({
    where: {
      users: { some: { clerkUserId: userId } },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      slug: true,
      industry: true,
      plan: true,
      n8nWebhookUrl: true,
      createdAt: true,
      _count: { select: { agents: true } },
    },
  });
}

export async function getWorkspace(id: string) {
  const userId = await requireUserId();
  const access = await assertWorkspaceAccess(userId, id);
  if (!access) return null;

  return db.workspace.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      slug: true,
      industry: true,
      plan: true,
      n8nWebhookUrl: true,
      createdAt: true,
    },
  });
}

export async function createWorkspace(
  _prev: WorkspaceFormState,
  formData: FormData
): Promise<WorkspaceFormState> {
  const userId = await requireUserId();

  const parsed = WorkspaceInput.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug") ?? "",
    industry: formData.get("industry"),
    plan: formData.get("plan") ?? "FREE",
    n8nWebhookUrl: formData.get("n8nWebhookUrl") ?? "",
  });

  if (!parsed.success) {
    const fieldErrors: WorkspaceFormState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof z.infer<typeof WorkspaceInput>;
      fieldErrors[key] = issue.message;
    }
    return { fieldErrors };
  }

  const data = parsed.data;

  let workspaceId: string;
  try {
    const workspace = await db.workspace.create({
      data: {
        name: data.name,
        slug: data.slug,
        industry: data.industry,
        plan: data.plan,
        n8nWebhookUrl: data.n8nWebhookUrl,
        users: {
          create: {
            clerkUserId: userId,
            role: "OWNER",
          },
        },
      },
    });
    workspaceId = workspace.id;
    logger.info("workspace.created", { workspaceId, userId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown DB error";
    // Unique constraint on slug — surface as field error so the user can change it.
    if (/slug/i.test(message) && /unique/i.test(message)) {
      return { fieldErrors: { slug: "That slug is already taken — try another." } };
    }
    logger.error("workspace.create.failed", { userId, error: message });
    return { error: "Could not create workspace. Please try again." };
  }

  revalidatePath("/workspaces");
  redirect(`/workspaces/${workspaceId}`);
}

export async function updateWorkspace(
  id: string,
  _prev: WorkspaceFormState,
  formData: FormData
): Promise<WorkspaceFormState> {
  const userId = await requireUserId();
  const access = await assertWorkspaceAccess(userId, id);
  if (!access) return { error: "Forbidden" };

  const parsed = WorkspaceInput.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug") ?? "",
    industry: formData.get("industry"),
    plan: formData.get("plan") ?? "FREE",
    n8nWebhookUrl: formData.get("n8nWebhookUrl") ?? "",
  });

  if (!parsed.success) {
    const fieldErrors: WorkspaceFormState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof z.infer<typeof WorkspaceInput>;
      fieldErrors[key] = issue.message;
    }
    return { fieldErrors };
  }

  const data = parsed.data;

  try {
    await db.workspace.update({
      where: { id },
      data: {
        name: data.name,
        slug: data.slug,
        industry: data.industry,
        plan: data.plan,
        n8nWebhookUrl: data.n8nWebhookUrl,
      },
    });
    logger.info("workspace.updated", { workspaceId: id, userId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown DB error";
    if (/slug/i.test(message) && /unique/i.test(message)) {
      return { fieldErrors: { slug: "That slug is already taken — try another." } };
    }
    logger.error("workspace.update.failed", { workspaceId: id, userId, error: message });
    return { error: "Could not save changes. Please try again." };
  }

  revalidatePath("/workspaces");
  revalidatePath(`/workspaces/${id}`);
  return { success: true };
}

export async function deleteWorkspace(id: string) {
  const userId = await requireUserId();
  const access = await assertWorkspaceAccess(userId, id);
  if (!access || access.role !== "OWNER") {
    throw new Error("Only owners can delete a workspace");
  }

  try {
    await db.workspace.delete({ where: { id } });
    logger.info("workspace.deleted", { workspaceId: id, userId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown DB error";
    logger.error("workspace.delete.failed", { workspaceId: id, userId, error: message });
    throw new Error("Could not delete workspace. Please try again.");
  }

  revalidatePath("/workspaces");
  redirect("/workspaces");
}
