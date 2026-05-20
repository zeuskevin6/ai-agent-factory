"use client";

import { useState, useTransition } from "react";
import { setAutomationStatus } from "@/lib/automations/actions";

export default function AutomationToggle({
  workspaceId,
  automationId,
  currentStatus,
}: {
  workspaceId: string;
  automationId: string;
  currentStatus: string;
}) {
  const [status, setStatus] = useState(currentStatus);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const isActive = status === "ACTIVE";

  function toggle() {
    const next = isActive ? "PAUSED" : "ACTIVE";
    const previous = status;
    // Optimistic update — but keep previous so we can revert if server rejects.
    setStatus(next);
    setError(null);

    startTransition(async () => {
      try {
        await setAutomationStatus(workspaceId, automationId, next);
      } catch (err) {
        // Revert UI so the toggle reflects the actual server state.
        setStatus(previous);
        setError(err instanceof Error ? err.message : "Could not update status");
      }
    });
  }

  return (
    <div className="flex flex-col gap-0.5 shrink-0">
      <button
        onClick={toggle}
        disabled={pending}
        title={isActive ? "Pause this automation" : "Activate this automation"}
        className={`relative w-9 h-5 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
          isActive ? "bg-green-500" : "bg-gray-700"
        } ${pending ? "opacity-50" : ""}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
            isActive ? "translate-x-4" : ""
          }`}
        />
      </button>
      {error && <span className="text-[10px] text-red-400">{error}</span>}
    </div>
  );
}
