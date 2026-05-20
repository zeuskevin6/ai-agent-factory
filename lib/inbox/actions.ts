"use server";

import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";

async function requireUserId() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

export type InboxFilter = {
  workspaceId?: string;
  channel?: "VOICE" | "WHATSAPP";
  outcome?: string;
  search?: string;
};

/**
 * Unified inbox: all conversations across every workspace the user can access,
 * threaded by customer, sorted by most recent activity.
 */
export async function listInbox(filter: InboxFilter = {}, limit = 100) {
  const userId = await requireUserId();

  const accessibleWorkspaces = await db.workspaceUser.findMany({
    where: { clerkUserId: userId },
    select: { workspaceId: true },
  });
  const workspaceIds = accessibleWorkspaces.map((w) => w.workspaceId);

  if (workspaceIds.length === 0) return [];

  // If caller requests a specific workspace, validate access first; otherwise
  // restrict to the set of accessible workspaces. Prevents foreign-id leak.
  const scope: string[] =
    filter.workspaceId && workspaceIds.includes(filter.workspaceId)
      ? [filter.workspaceId]
      : workspaceIds;

  const where: Record<string, unknown> = {
    workspaceId: { in: scope },
  };
  if (filter.channel) where.channel = filter.channel;
  if (filter.outcome) where.outcome = filter.outcome;
  if (filter.search) {
    where.OR = [
      { summary: { contains: filter.search, mode: "insensitive" } },
      { customer: { name: { contains: filter.search, mode: "insensitive" } } },
      { customer: { phone: { contains: filter.search } } },
    ];
  }

  return db.conversation.findMany({
    where,
    orderBy: { startedAt: "desc" },
    take: limit,
    select: {
      id: true,
      channel: true,
      startedAt: true,
      endedAt: true,
      summary: true,
      outcome: true,
      workspace: { select: { id: true, name: true, industry: true } },
      agent: { select: { id: true, name: true } },
      customer: {
        select: { id: true, name: true, phone: true, email: true, whatsappId: true },
      },
      _count: { select: { messages: true } },
    },
  });
}

export async function getInboxStats() {
  const userId = await requireUserId();

  const accessibleWorkspaces = await db.workspaceUser.findMany({
    where: { clerkUserId: userId },
    select: { workspaceId: true },
  });
  const workspaceIds = accessibleWorkspaces.map((w) => w.workspaceId);

  if (workspaceIds.length === 0) {
    return { total: 0, voice: 0, chat: 0, booked: 0, missed: 0, last24h: 0 };
  }

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [total, voice, chat, booked, missed, last24h] = await Promise.all([
    db.conversation.count({ where: { workspaceId: { in: workspaceIds } } }),
    db.conversation.count({
      where: { workspaceId: { in: workspaceIds }, channel: "VOICE" },
    }),
    db.conversation.count({
      where: { workspaceId: { in: workspaceIds }, channel: "WHATSAPP" },
    }),
    db.conversation.count({
      where: { workspaceId: { in: workspaceIds }, outcome: "BOOKED" },
    }),
    db.conversation.count({
      where: { workspaceId: { in: workspaceIds }, outcome: "MISSED" },
    }),
    db.conversation.count({
      where: { workspaceId: { in: workspaceIds }, startedAt: { gte: since24h } },
    }),
  ]);

  return { total, voice, chat, booked, missed, last24h };
}
