import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Plus, ArrowRight, Phone } from "lucide-react";
import { getWorkspace } from "@/lib/workspaces/actions";
import { listAgents } from "@/lib/agents/actions";

const STATUS_STYLES: Record<string, string> = {
  DRAFT: "bg-gray-800 text-gray-300 border-gray-700",
  ACTIVE: "bg-emerald-950 text-emerald-300 border-emerald-900",
  PAUSED: "bg-amber-950 text-amber-300 border-amber-900",
  ARCHIVED: "bg-gray-900 text-gray-500 border-gray-800",
};

export default async function WorkspaceAgentsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: workspaceId } = await params;
  const workspace = await getWorkspace(workspaceId);
  if (!workspace) notFound();

  const agents = await listAgents(workspaceId);

  return (
    <div>
      <Link
        href={`/workspaces/${workspaceId}`}
        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 mb-4"
      >
        <ChevronLeft size={14} /> {workspace.name}
      </Link>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">Agents</h1>
          <p className="text-sm text-gray-500 mt-1">
            Voice and chat agents deployed for {workspace.name}.
          </p>
        </div>
        <Link
          href={`/workspaces/${workspaceId}/agents/new`}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-md transition-colors"
        >
          <Plus size={16} />
          New Agent
        </Link>
      </div>

      {agents.length === 0 ? (
        <div className="rounded-lg border border-gray-800 bg-gray-900 p-12 text-center">
          <p className="text-gray-400 text-sm mb-1">No agents yet.</p>
          <p className="text-gray-600 text-xs">
            Pick an industry template to create your first agent.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-gray-800 bg-gray-900 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-900 border-b border-gray-800">
              <tr className="text-left text-xs uppercase tracking-wider text-gray-500">
                <th className="px-5 py-3 font-medium">Agent</th>
                <th className="px-5 py-3 font-medium">Template</th>
                <th className="px-5 py-3 font-medium">Channels</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {agents.map((a) => (
                <tr key={a.id} className="hover:bg-gray-800/40 transition-colors">
                  <td className="px-5 py-3 text-white font-medium">{a.name}</td>
                  <td className="px-5 py-3 text-gray-400">{a.template.name}</td>
                  <td className="px-5 py-3 text-gray-400">
                    {a.channels.length === 0 ? (
                      <span className="text-gray-600">—</span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Phone size={12} className="text-indigo-400" />
                        {a.channels.map((c) => c.kind).join(", ")}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                        STATUS_STYLES[a.status] ?? STATUS_STYLES.DRAFT
                      }`}
                    >
                      {a.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link
                      href={`/workspaces/${workspaceId}/agents/${a.id}`}
                      className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 text-xs font-medium"
                    >
                      Open <ArrowRight size={12} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
