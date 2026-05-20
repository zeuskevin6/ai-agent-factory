import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  Phone,
  MessageSquare,
  User,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  TrendingUp,
} from "lucide-react";
import { listInbox, getInboxStats } from "@/lib/inbox/actions";

const CHANNEL_ICON = {
  VOICE: Phone,
  WHATSAPP: MessageSquare,
};

const OUTCOME_STYLES: Record<string, { label: string; class: string }> = {
  BOOKED:        { label: "Booked",    class: "bg-green-900/40 text-green-400 border-green-800" },
  LEAD_CAPTURED: { label: "Lead",      class: "bg-blue-900/40 text-blue-400 border-blue-800" },
  TRANSFERRED:   { label: "Transfer",  class: "bg-purple-900/40 text-purple-400 border-purple-800" },
  RESOLVED:      { label: "Resolved",  class: "bg-gray-800 text-gray-300 border-gray-700" },
  MISSED:        { label: "Missed",    class: "bg-red-900/40 text-red-400 border-red-800" },
  ABANDONED:     { label: "Abandoned", class: "bg-yellow-900/40 text-yellow-400 border-yellow-800" },
};

function fmt(d: Date | string | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
}

function duration(start: Date | string, end: Date | string | null) {
  if (!end) return null;
  const s = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ channel?: string; workspace?: string; search?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const params = await searchParams;
  const [conversations, stats] = await Promise.all([
    listInbox({
      channel: params.channel as "VOICE" | "WHATSAPP" | undefined,
      workspaceId: params.workspace,
      search: params.search,
    }),
    getInboxStats(),
  ]);

  const statCards = [
    { label: "Total", value: stats.total, icon: TrendingUp },
    { label: "Last 24h", value: stats.last24h, icon: Clock },
    { label: "Booked", value: stats.booked, icon: CheckCircle2 },
    { label: "Missed", value: stats.missed, icon: XCircle },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">Inbox</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            All conversations across every client — voice + WhatsApp, threaded by customer.
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {statCards.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-lg border border-gray-800 bg-gray-900 p-4"
          >
            <div className="flex items-center gap-2 text-gray-500 text-xs uppercase tracking-wider mb-2">
              <Icon size={12} />
              {label}
            </div>
            <p className="text-2xl font-semibold text-white">{value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {[
          { label: "All", href: "/inbox" },
          { label: "Voice", href: "/inbox?channel=VOICE" },
          { label: "WhatsApp", href: "/inbox?channel=WHATSAPP" },
        ].map(({ label, href }) => {
          const active =
            (label === "All" && !params.channel) ||
            (label === "Voice" && params.channel === "VOICE") ||
            (label === "WhatsApp" && params.channel === "WHATSAPP");
          return (
            <Link
              key={label}
              href={href}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                active
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-800 text-gray-400 hover:text-gray-100"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </div>

      {/* Conversation list */}
      {conversations.length === 0 ? (
        <div className="rounded-lg border border-gray-800 bg-gray-900 p-12 text-center">
          <MessageSquare size={32} className="text-gray-700 mx-auto mb-3" />
          <p className="text-gray-400 text-sm">No conversations yet.</p>
          <p className="text-gray-600 text-xs mt-1">
            They appear here after an agent completes a call or chat.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-gray-800 bg-gray-900 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800">
                <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium uppercase tracking-wider">Customer</th>
                <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium uppercase tracking-wider">Agent</th>
                <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium uppercase tracking-wider">When</th>
                <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium uppercase tracking-wider">Duration</th>
                <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium uppercase tracking-wider">Outcome</th>
                <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium uppercase tracking-wider w-1/3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {conversations.map((c) => {
                const ChannelIcon = CHANNEL_ICON[c.channel] ?? MessageSquare;
                const outcome = c.outcome ? OUTCOME_STYLES[c.outcome] : null;
                const dur = duration(c.startedAt, c.endedAt);
                return (
                  <tr
                    key={c.id}
                    className="hover:bg-gray-800/40 transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <ChannelIcon size={13} className="text-gray-500 shrink-0" />
                        {c.customer ? (
                          <div>
                            <Link
                              href={`/workspaces/${c.workspace.id}/customers/${c.customer.id}`}
                              className="text-white font-medium hover:text-indigo-300"
                            >
                              {c.customer.name ?? c.customer.phone ?? c.customer.whatsappId ?? "Unknown"}
                            </Link>
                            {c.customer.phone && (
                              <p className="text-xs text-gray-500">{c.customer.phone}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-500 flex items-center gap-1">
                            <User size={11} /> Unknown
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <Link
                        href={`/workspaces/${c.workspace.id}`}
                        className="text-gray-300 hover:text-white"
                      >
                        {c.workspace.name}
                      </Link>
                      <p className="text-xs text-gray-500">{c.agent.name}</p>
                    </td>
                    <td className="px-5 py-3 text-gray-400 text-xs whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Calendar size={11} />
                        {fmt(c.startedAt)}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-gray-400 text-xs">
                      {dur ?? "—"}
                    </td>
                    <td className="px-5 py-3">
                      {outcome ? (
                        <span className={`px-2 py-0.5 rounded text-xs border ${outcome.class}`}>
                          {outcome.label}
                        </span>
                      ) : (
                        <span className="text-gray-600 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-gray-400 text-xs max-w-xs">
                      <Link
                        href={`/workspaces/${c.workspace.id}/conversations/${c.id}`}
                        className="hover:text-indigo-300 line-clamp-2"
                      >
                        {c.summary ?? "View transcript →"}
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
