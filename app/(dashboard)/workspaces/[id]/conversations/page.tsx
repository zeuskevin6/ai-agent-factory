import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Phone, MessageSquare, ArrowRight } from "lucide-react";
import { getWorkspace } from "@/lib/workspaces/actions";
import { listConversations } from "@/lib/conversations/actions";

function duration(startedAt: Date, endedAt: Date | null): string {
  if (!endedAt) return "ongoing";
  const sec = Math.round((endedAt.getTime() - startedAt.getTime()) / 1000);
  if (sec < 60) return `${sec}s`;
  return `${Math.floor(sec / 60)}m ${sec % 60}s`;
}

export default async function ConversationsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: workspaceId } = await params;
  const workspace = await getWorkspace(workspaceId);
  if (!workspace) notFound();

  const conversations = await listConversations(workspaceId);

  return (
    <div>
      <Link
        href={`/workspaces/${workspaceId}`}
        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 mb-4"
      >
        <ChevronLeft size={14} /> {workspace.name}
      </Link>

      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-white">Conversations</h1>
        <p className="text-sm text-gray-500 mt-1">
          Every voice call and WhatsApp exchange for {workspace.name}.
        </p>
      </div>

      {conversations.length === 0 ? (
        <div className="rounded-lg border border-gray-800 bg-gray-900 p-12 text-center">
          <p className="text-gray-400 text-sm mb-1">No conversations yet.</p>
          <p className="text-gray-600 text-xs">
            They appear here automatically after a call ends or a WhatsApp
            session closes.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-gray-800 bg-gray-900 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-800">
              <tr className="text-left text-xs uppercase tracking-wider text-gray-500">
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-5 py-3 font-medium">Agent</th>
                <th className="px-5 py-3 font-medium">Channel</th>
                <th className="px-5 py-3 font-medium">Duration</th>
                <th className="px-5 py-3 font-medium">Summary</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {conversations.map((c) => {
                const meta = c.metadata as Record<string, unknown>;
                return (
                  <tr key={c.id} className="hover:bg-gray-800/40 transition-colors">
                    <td className="px-5 py-3 text-gray-300 whitespace-nowrap">
                      {new Date(c.startedAt).toLocaleDateString()}{" "}
                      <span className="text-gray-600 text-xs">
                        {new Date(c.startedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-gray-400">{c.agent.name}</td>
                    <td className="px-5 py-3">
                      {c.channel === "VOICE" ? (
                        <span className="inline-flex items-center gap-1 text-indigo-400 text-xs">
                          <Phone size={11} /> Voice
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-400 text-xs">
                          <MessageSquare size={11} /> WhatsApp
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-gray-400 text-xs">
                      {duration(c.startedAt, c.endedAt)}
                    </td>
                    <td className="px-5 py-3 text-gray-500 text-xs max-w-xs truncate">
                      {c.summary ??
                        (typeof meta?.transcript === "string"
                          ? meta.transcript.slice(0, 80) + "…"
                          : "—")}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/workspaces/${workspaceId}/conversations/${c.id}`}
                        className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 text-xs font-medium"
                      >
                        View <ArrowRight size={12} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
