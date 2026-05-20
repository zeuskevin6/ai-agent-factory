"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteWorkspace } from "@/lib/workspaces/actions";

export default function DeleteWorkspaceButton({
  id,
  name,
}: {
  id: string;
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
        Delete Workspace
      </button>
    );
  }

  return (
    <div className="rounded-md border border-red-900 bg-red-950/30 p-4 space-y-3">
      <p className="text-sm text-red-200">
        Permanently delete <strong>{name}</strong>? This also deletes all its
        agents, knowledge base, and conversations. This cannot be undone.
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            startTransition(async () => {
              await deleteWorkspace(id);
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
