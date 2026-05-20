import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Phone, MessageSquare, TrendingUp, Calendar, CheckCircle2, Clock } from "lucide-react";

function fmt(d: Date | string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
}

function duration(start: Date | string, end: Date | string | null) {
  if (!end) return null;
  const s = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

const OUTCOME_STYLES: Record<string, { label: string; class: string }> = {
  BOOKED:        { label: "Booked",    class: "bg-green-900/40 text-green-400" },
  LEAD_CAPTURED: { label: "Lead",      class: "bg-blue-900/40 text-blue-400" },
  RESOLVED:      { label: "Resolved",  class: "bg-gray-800 text-gray-300" },
  MISSED:        { label: "Missed",    class: "bg-red-900/40 text-red-400" },
  ABANDONED:     { label: "Abandoned", class: "bg-yellow-900/40 text-yellow-400" },
  TRANSFERRED:   { label: "Transfer",  class: "bg-purple-900/40 text-purple-400" },
};

export default async function ClientPortalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const workspace = await db.workspace.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      industry: true,
      brandColor: true,
      logoUrl: true,
      agents: { select: { id: true, name: true, status: true } },
      conversations: {
        orderBy: { startedAt: "desc" },
        take: 30,
        select: {
          id: true,
          channel: true,
          startedAt: true,
          endedAt: true,
          summary: true,
          outcome: true,
          customer: { select: { name: true, phone: true } },
          agent: { select: { name: true } },
          _count: { select: { messages: true } },
        },
      },
      _count: {
        select: { conversations: true, customers: true },
      },
    },
  });

  if (!workspace) notFound();

  const brand = workspace.brandColor ?? "#6366f1";
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recent = workspace.conversations.filter(
    (c) => new Date(c.startedAt) >= since7d
  );
  const booked = workspace.conversations.filter((c) => c.outcome === "BOOKED").length;
  const activeAgents = workspace.agents.filter((a) => a.status === "ACTIVE").length;

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Brand header */}
      <header
        className="border-b border-gray-800 px-6 py-4 flex items-center gap-3"
        style={{ borderBottomColor: `${brand}30` }}
      >
        {workspace.logoUrl && (
          <img src={workspace.logoUrl} alt="logo" className="h-8 w-8 rounded object-cover" />
        )}
        <div>
          <h1 className="font-semibold text-white">{workspace.name}</h1>
          <p className="text-xs text-gray-500">AI Agent Dashboard</p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <span
            className="w-2 h-2 rounded-full animate-pulse"
            style={{ backgroundColor: activeAgents > 0 ? "#4ade80" : "#6b7280" }}
          />
          <span className="text-xs text-gray-400">
            {activeAgents} agent{activeAgents !== 1 ? "s" : ""} live
          </span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Calls this week",  value: recent.length,              icon: Phone },
            { label: "Bookings",         value: booked,                     icon: CheckCircle2 },
            { label: "Total customers",  value: workspace._count.customers, icon: TrendingUp },
            { label: "Active agents",    value: activeAgents,               icon: Clock },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-xl border border-gray-800 bg-gray-900 p-5">
              <div className="flex items-center gap-2 text-gray-500 text-xs uppercase tracking-wider mb-2">
                <Icon size={12} />
                {label}
              </div>
              <p className="text-3xl font-semibold text-white">{value}</p>
            </div>
          ))}
        </div>

        {/* Recent conversations */}
        <section>
          <h2 className="text-sm font-semibold text-gray-300 mb-4 flex items-center gap-2">
            <Calendar size={14} />
            Recent conversations
          </h2>
          {workspace.conversations.length === 0 ? (
            <div className="rounded-xl border border-gray-800 bg-gray-900 p-10 text-center">
              <p className="text-gray-500 text-sm">No conversations yet — they appear here in real time.</p>
            </div>
          ) : (
            <div className="rounded-xl border border-gray-800 bg-gray-900 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-800">
                    <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium">Customer</th>
                    <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium">Channel</th>
                    <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium">When</th>
                    <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium">Duration</th>
                    <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium">Outcome</th>
                    <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {workspace.conversations.map((c) => {
                    const outcome = c.outcome ? OUTCOME_STYLES[c.outcome] : null;
                    const dur = duration(c.startedAt, c.endedAt);
                    const ChannelIcon = c.channel === "VOICE" ? Phone : MessageSquare;
                    return (
                      <tr key={c.id} className="hover:bg-gray-800/30">
                        <td className="px-5 py-3 text-white">
                          {c.customer?.name ?? c.customer?.phone ?? "Unknown"}
                        </td>
                        <td className="px-5 py-3">
                          <span className="flex items-center gap-1.5 text-gray-400 text-xs">
                            <ChannelIcon size={12} />
                            {c.channel === "VOICE" ? "Voice call" : "WhatsApp"}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-gray-400 text-xs">{fmt(c.startedAt)}</td>
                        <td className="px-5 py-3 text-gray-400 text-xs">{dur ?? "—"}</td>
                        <td className="px-5 py-3">
                          {outcome ? (
                            <span className={`px-2 py-0.5 rounded text-xs ${outcome.class}`}>
                              {outcome.label}
                            </span>
                          ) : <span className="text-gray-600 text-xs">—</span>}
                        </td>
                        <td className="px-5 py-3 text-gray-400 text-xs max-w-xs">
                          <span className="line-clamp-2">{c.summary ?? "—"}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="text-center text-xs text-gray-700 mt-8">
          Powered by AI Agent Factory
        </p>
      </main>
    </div>
  );
}
