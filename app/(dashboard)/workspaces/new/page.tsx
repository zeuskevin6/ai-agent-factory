import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import WorkspaceForm from "@/components/workspaces/WorkspaceForm";
import { createWorkspace } from "@/lib/workspaces/actions";

export default function NewWorkspacePage() {
  return (
    <div>
      <Link
        href="/workspaces"
        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 mb-4"
      >
        <ChevronLeft size={14} /> Back to workspaces
      </Link>

      <h1 className="text-2xl font-semibold text-white mb-1">New Workspace</h1>
      <p className="text-sm text-gray-500 mb-8">
        A workspace represents one client. You&apos;ll add agents, knowledge
        base sources, and the n8n webhook URL after creation.
      </p>

      <WorkspaceForm action={createWorkspace} submitLabel="Create Workspace" />
    </div>
  );
}
