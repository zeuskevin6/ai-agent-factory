"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { logger } from "@/lib/monitoring/logger";

/**
 * Quick Setup — the 30-second path from "I have a new client" to a draft
 * agent ready for deploy.
 *
 * The operator answers three questions:
 *   1. Client business name
 *   2. Industry (dental, salon, law, real estate)
 *   3. Transfer phone number
 *
 * The action:
 *   - Creates a workspace named after the business
 *   - Adds the operator as OWNER
 *   - Finds the matching global template
 *   - Creates a DRAFT agent with sensible defaults pre-filled
 *   - Redirects to the agent edit page, where remaining required fields
 *     can be filled in before deploy
 */

const INDUSTRY_TO_TEMPLATE_INDUSTRY = {
  DENTAL_CLINIC: "DENTAL_CLINIC",
  SALON_SPA: "SALON_SPA",
  LAW_FIRM: "LAW_FIRM",
  REAL_ESTATE: "REAL_ESTATE",
} as const;

const QuickSetupInput = z.object({
  businessName: z
    .string()
    .min(2, "Business name must be at least 2 characters")
    .max(80),
  industry: z.enum(
    ["DENTAL_CLINIC", "SALON_SPA", "LAW_FIRM", "REAL_ESTATE"],
    { message: "Pick a business type" }
  ),
  transferNumber: z
    .string()
    .min(7, "Enter a real phone number (7+ digits)")
    .refine(
      (v) => v.replace(/\D/g, "").length >= 7,
      "Enter a real phone number (7+ digits)"
    ),
});

export type QuickSetupState = {
  error?: string;
  fieldErrors?: Partial<Record<keyof z.infer<typeof QuickSetupInput>, string>>;
};

export async function quickSetup(
  _prev: QuickSetupState,
  formData: FormData
): Promise<QuickSetupState> {
  const { userId } = await auth();
  if (!userId) return { error: "You need to sign in first." };

  const parsed = QuickSetupInput.safeParse({
    businessName: formData.get("businessName"),
    industry: formData.get("industry"),
    transferNumber: formData.get("transferNumber"),
  });

  if (!parsed.success) {
    const fieldErrors: QuickSetupState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof z.infer<typeof QuickSetupInput>;
      fieldErrors[key] = issue.message;
    }
    return { fieldErrors };
  }

  const { businessName, industry, transferNumber } = parsed.data;

  // Find the matching global template. Falls back to the first global template
  // for that industry — there's typically only one per industry.
  const template = await db.template.findFirst({
    where: {
      isGlobal: true,
      industry: INDUSTRY_TO_TEMPLATE_INDUSTRY[industry],
    },
    orderBy: { createdAt: "desc" },
  });

  if (!template) {
    return {
      error:
        "No template available for that business type yet. Run 'npm run db:seed' to install built-in templates.",
    };
  }

  // Pre-fill the business overrides with what the operator gave us.
  // Anything else required by the template stays empty and will be flagged
  // on the agent edit page as "fill before deploying".
  const overrides: Record<string, string> = {
    businessName,
    transferNumber,
    phone: transferNumber,
  };

  let workspaceId: string;
  let agentId: string;
  try {
    // One transaction — either both rows land or neither does.
    const result = await db.$transaction(async (tx) => {
      const workspace = await tx.workspace.create({
        data: {
          name: businessName,
          industry,
          plan: "FREE",
          users: {
            create: { clerkUserId: userId, role: "OWNER" },
          },
        },
      });

      const agent = await tx.agent.create({
        data: {
          workspaceId: workspace.id,
          templateId: template.id,
          name: `${businessName} Receptionist`,
          overridesJson: overrides as object,
          status: "DRAFT",
        },
      });

      return { workspaceId: workspace.id, agentId: agent.id };
    });

    workspaceId = result.workspaceId;
    agentId = result.agentId;

    logger.info("quick_setup.created", {
      workspaceId,
      agentId,
      industry,
      userId,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    logger.error("quick_setup.failed", { userId, error: message });
    return { error: "Could not set up the agent. Please try again." };
  }

  revalidatePath("/workspaces");
  revalidatePath("/dashboard");
  redirect(`/workspaces/${workspaceId}/agents/${agentId}`);
}
