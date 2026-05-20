"use server";

import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";

async function requireWorkspaceAccess(workspaceId: string) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  const access = await assertWorkspaceAccess(userId, workspaceId);
  if (!access) throw new Error("Forbidden");
}

export async function listConversations(workspaceId: string, limit = 50) {
  await requireWorkspaceAccess(workspaceId);

  return db.conversation.findMany({
    where: { workspaceId },
    orderBy: { startedAt: "desc" },
    take: limit,
    select: {
      id: true,
      channel: true,
      externalId: true,
      startedAt: true,
      endedAt: true,
      summary: true,
      metadata: true,
      agent: { select: { id: true, name: true } },
      _count: { select: { messages: true } },
    },
  });
}

export async function getConversation(workspaceId: string, conversationId: string) {
  await requireWorkspaceAccess(workspaceId);

  return db.conversation.findFirst({
    where: { id: conversationId, workspaceId },
    include: {
      agent: { select: { id: true, name: true } },
      messages: {
        orderBy: { ts: "asc" },
        select: {
          id: true,
          role: true,
          content: true,
          audioUrl: true,
          toolCallsJson: true,
          ts: true,
        },
      },
    },
  });
}
