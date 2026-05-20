"use client";

import { useState, useTransition } from "react";
import { Rocket, Loader2 } from "lucide-react";
import { deployAgent, type DeployResult } from "@/lib/agents/actions";

export default function DeployAgentButton({
  workspaceId,
  agentId,
  label,
}: {
  workspaceId: string;
  agentId: string;
  label: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<DeployResult | null>(null);

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          setResult(null);
          startTransition(async () => {
            const r = await deployAgent(workspaceId, agentId);
            setResult(r);
          });
        }}
        className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white text-sm font-medium rounded-md transition-colors"
      >
        {isPending ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Deploying to Vapi…
          </>
        ) : (
          <>
            <Rocket size={16} />
            {label}
          </>
        )}
      </button>

      {result?.ok && (
        <div className="rounded-md border border-emerald-900 bg-emerald-950/40 p-3 text-sm">
          <p className="text-emerald-300 font-medium mb-1">Deploy successful</p>
          <p className="text-emerald-200/80 text-xs">
            Vapi assistant ID:{" "}
            <code className="px-1 py-0.5 bg-emerald-950 rounded">
              {result.assistantId}
            </code>
          </p>
          <p className="text-emerald-200/80 text-xs mt-1">
            Attach a phone number to this assistant in the Vapi dashboard to
            start receiving calls.
          </p>
        </div>
      )}

      {result && !result.ok && (
        <div className="rounded-md border border-red-900 bg-red-950/40 p-3 text-sm">
          <p className="text-red-300 font-medium mb-1">Deploy failed</p>
          <p className="text-red-200/80 text-xs break-words">{result.error}</p>
        </div>
      )}
    </div>
  );
}
