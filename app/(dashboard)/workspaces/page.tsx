import Link from "next/link";
import { listWorkspaces } from "@/lib/workspaces/actions";
import { Plus, ArrowRight } from "lucide-react";

const INDUSTRY_LABELS: Record<string, string> = {
  DENTAL_CLINIC: "Dental",
  SALON_SPA: "Salon",
  LAW_FIRM: "Law",
  REAL_ESTATE: "Real Estate",
  MEDICAL_PRACTICE: "Medical",
  ACCOUNTING_FIRM: "Accounting",
  SMALL_BUSINESS: "Small Biz",
  OTHER: "Other",
};

export default async function WorkspacesPage() {
  const workspaces = await listWorkspaces();

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">Workspaces</h1>
          <p className="text-sm text-gray-500 mt-1">
            One workspace per client. All agents, knowledge, and conversations
            are scoped to a workspace.
          </p>
        </div>
        <Link
          href="/workspaces/new"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-md transition-colors"
        >
          <Plus size={16} />
          New Workspace
        </Link>
      </div>

      {workspaces.length === 0 ? (
        <div className="rounded-lg border border-gray-800 bg-gray-900 p-12 text-center">
          <p className="text-gray-400 text-sm mb-1">No workspaces yet.</p>
          <p className="text-gray-600 text-xs">
            Create one to onboard your first client.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-gray-800 bg-gray-900 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-900 border-b border-gray-800">
              <tr className="text-left text-xs uppercase tracking-wider text-gray-500">
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Industry</th>
                <th className="px-5 py-3 font-medium">Plan</th>
                <th className="px-5 py-3 font-medium">Agents</th>
                <th className="px-5 py-3 font-medium">n8n</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {workspaces.map((w) => (
                <tr
                  key={w.id}
                  className="hover:bg-gray-800/40 transition-colors"
                >
                  <td className="px-5 py-3 text-white font-medium">{w.name}</td>
                  <td className="px-5 py-3 text-gray-400">
                    {INDUSTRY_LABELS[w.industry] ?? w.industry}
                  </td>
                  <td className="px-5 py-3 text-gray-400">
                    {w.plan.charAt(0) + w.plan.slice(1).toLowerCase()}
                  </td>
                  <td className="px-5 py-3">
                    <Link
                      href={`/workspaces/${w.id}/agents`}
                      className="text-gray-400 hover:text-indigo-400 transition-colors"
                    >
                      {w._count.agents}
                    </Link>
                  </td>
                  <td className="px-5 py-3">
                    {w.n8nWebhookUrl ? (
                      <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    ) : (
                      <span className="inline-flex h-1.5 w-1.5 rounded-full bg-gray-700" />
                    )}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link
                      href={`/workspaces/${w.id}`}
                      className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 text-xs font-medium"
                    >
                      Manage <ArrowRight size={12} />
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
