"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteAgent } from "@/lib/agents/actions";

export default function DeleteAgentButton({
  workspaceId,
  agentId,
  name,
}: {
  workspaceId: string;
  agentId: string;
  name: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-red-400 hover:text-red-300 hover:bg-red-950/30 border border-red-900/50 rounded-md text-sm font-medium transition-colors"
      >
        <Trash2 size={14} />
        Delete Agent
      </button>
    );
  }

  return (
    <div className="rounded-md border border-red-900 bg-red-950/30 p-4 space-y-3">
      <p className="text-sm text-red-200">
        Permanently delete <strong>{name}</strong>? This removes the agent and
        all its conversation history. The Vapi assistant is not automatically
        deleted — clean it up manually in the Vapi dashboard.
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            startTransition(async () => {
              await deleteAgent(workspaceId, agentId);
            });
          }}
          className="px-3 py-1.5 bg-red-600 hover:bg-red-500 disabled:bg-gray-700 text-white text-xs font-medium rounded-md"
        >
          {isPending ? "Deleting…" : "Yes, delete"}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => setConfirming(false)}
          className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-medium rounded-md"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
