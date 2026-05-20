"use server";

import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";

async function requireAccess(workspaceId: string) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  const access = await assertWorkspaceAccess(userId, workspaceId);
  if (!access) throw new Error("Forbidden");
}

export async function listCustomers(workspaceId: string, limit = 100) {
  await requireAccess(workspaceId);
  return db.customer.findMany({
    where: { workspaceId },
    orderBy: { lastSeenAt: "desc" },
    take: limit,
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      whatsappId: true,
      notes: true,
      tags: true,
      firstSeenAt: true,
      lastSeenAt: true,
      _count: { select: { conversations: true } },
    },
  });
}

export async function getCustomer(workspaceId: string, customerId: string) {
  await requireAccess(workspaceId);
  return db.customer.findFirst({
    where: { id: customerId, workspaceId },
    include: {
      conversations: {
        orderBy: { startedAt: "desc" },
        select: {
          id: true,
          channel: true,
          startedAt: true,
          endedAt: true,
          summary: true,
          outcome: true,
          agent: { select: { id: true, name: true } },
        },
      },
    },
  });
}
