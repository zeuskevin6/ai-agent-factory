import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";
import PreviewChat from "@/components/agents/PreviewChat";

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const { id: workspaceId } = await params;
  const access = await assertWorkspaceAccess(userId, workspaceId);
  if (!access) redirect("/workspaces");

  const agents = await db.agent.findMany({
    where: { workspaceId, status: "ACTIVE" },
    select: { id: true, name: true },
    orderBy: { createdAt: "desc" },
  });

  if (agents.length === 0) {
    return (
      <div className="max-w-lg mx-auto mt-16 text-center">
        <p className="text-gray-300 font-medium mb-2">No active agents in this workspace.</p>
        <p className="text-gray-500 text-sm">Deploy an agent first, then come back to preview it.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-white">Live Preview</h1>
        <p className="text-sm text-gray-500 mt-1">
          Chat with your deployed agent exactly as a client would — without a phone.
        </p>
      </div>
      <PreviewChat agents={agents} workspaceId={workspaceId} />
    </div>
  );
}
