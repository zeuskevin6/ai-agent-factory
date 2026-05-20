import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import {
  Zap, MessageSquare, Bot, Phone, ArrowRight,
  AlertTriangle, CheckCircle2, Clock, Sparkles,
} from "lucide-react";

async function getTodayData(userId: string) {
  const workspaces = await db.workspace.findMany({
    where: { users: { some: { clerkUserId: userId } } },
    select: {
      id: true,
      name: true,
      industry: true,
      agents: {
        select: { id: true, name: true, status: true },
      },
      automations: {
        where: { status: "ACTIVE" },
        select: { id: true, name: true },
      },
      _count: {
        select: { conversations: true, customers: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const workspaceIds = workspaces.map((w) => w.id);
  if (workspaceIds.length === 0) {
    return { workspaces, actionCards: [], stats: null };
  }

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [recentConvs, failedRuns, agentCount, activeAutomations] = await Promise.all([
    db.conversation.count({
      where: { workspaceId: { in: workspaceIds }, startedAt: { gte: since24h } },
    }),
    db.automationRun.count({
      where: { workspaceId: { in: workspaceIds }, status: "FAILED", ranAt: { gte: since24h } },
    }),
    db.agent.count({
      where: { workspaceId: { in: workspaceIds }, status: "ACTIVE" },
    }),
    db.automation.count({
      where: { workspaceId: { in: workspaceIds }, status: "ACTIVE" },
    }),
  ]);

  const actionCards = [];

  if (recentConvs > 0) {
    actionCards.push({
      icon: MessageSquare,
      color: "text-indigo-400",
      bg: "bg-indigo-950/40 border-indigo-900",
      title: `${recentConvs} conversation${recentConvs > 1 ? "s" : ""} in the last 24h`,
      desc: "Review transcripts and customer details.",
      href: "/inbox",
      cta: "Open Inbox",
    });
  }

  if (failedRuns > 0) {
    actionCards.push({
      icon: AlertTriangle,
      color: "text-red-400",
      bg: "bg-red-950/40 border-red-900",
      title: `${failedRuns} automation${failedRuns > 1 ? "s" : ""} failed in the last 24h`,
      desc: "Check your n8n webhook or action config.",
      href: workspaces[0] ? `/workspaces/${workspaces[0].id}/automations` : "/workspaces",
      cta: "View automations",
    });
  }

  const draftAgents = workspaces.flatMap((w) =>
    w.agents.filter((a) => a.status === "DRAFT").map((a) => ({ ...a, workspaceId: w.id }))
  );
  if (draftAgents.length > 0) {
    actionCards.push({
      icon: Bot,
      color: "text-yellow-400",
      bg: "bg-yellow-950/40 border-yellow-900",
      title: `${draftAgents.length} agent${draftAgents.length > 1 ? "s" : ""} not yet deployed`,
      desc: `${draftAgents[0].name} is in Draft — deploy it to go live.`,
      href: `/workspaces/${draftAgents[0].workspaceId}/agents/${draftAgents[0].id}`,
      cta: "Deploy agent",
    });
  }

  if (workspaces.length === 0) {
    actionCards.push({
      icon: Sparkles,
      color: "text-indigo-400",
      bg: "bg-indigo-950/40 border-indigo-900",
      title: "Onboard your first client",
      desc: "Three questions. Agent ready in 30 seconds.",
      href: "/setup",
      cta: "Quick Setup",
    });
  }

  return {
    workspaces,
    actionCards,
    stats: { recentConvs, agentCount, activeAutomations, totalClients: workspaces.length },
  };
}

const INDUSTRY_LABELS: Record<string, string> = {
  DENTAL_CLINIC: "Dental", SALON_SPA: "Salon", LAW_FIRM: "Law",
  REAL_ESTATE: "Real Estate", MEDICAL_PRACTICE: "Medical",
  ACCOUNTING_FIRM: "Accounting", SMALL_BUSINESS: "Small Biz", OTHER: "Other",
};

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const { workspaces, actionCards, stats } = await getTodayData(userId);

  return (
    <div className="max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">Today</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date())}
          </p>
        </div>
        <Link
          href="/setup"
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Sparkles size={14} />
          New client
        </Link>
      </div>

      {/* Action cards — ADHD focus list, max 5 */}
      {actionCards.length > 0 ? (
        <section className="space-y-3 mb-8">
          {actionCards.slice(0, 5).map((card, i) => {
            const Icon = card.icon;
            return (
              <Link
                key={i}
                href={card.href}
                className={`flex items-center gap-4 rounded-xl border p-4 hover:brightness-110 transition-all ${card.bg}`}
              >
                <div className={`shrink-0 ${card.color}`}>
                  <Icon size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-medium text-sm">{card.title}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{card.desc}</p>
                </div>
                <div className="shrink-0 flex items-center gap-1 text-xs text-gray-400">
                  {card.cta} <ArrowRight size={12} />
                </div>
              </Link>
            );
          })}
        </section>
      ) : workspaces.length > 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-green-900 bg-green-950/30 p-4 mb-8">
          <CheckCircle2 size={20} className="text-green-400 shrink-0" />
          <div>
            <p className="text-white font-medium text-sm">All good — nothing needs attention.</p>
            <p className="text-xs text-gray-400 mt-0.5">Agents are live. Automations running. Inbox is clear.</p>
          </div>
        </div>
      ) : null}

      {/* Quick stats row */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          {[
            { label: "Clients", value: stats.totalClients, icon: CheckCircle2, href: "/workspaces" },
            { label: "Active agents", value: stats.agentCount, icon: Bot, href: "/workspaces" },
            { label: "Conversations 24h", value: stats.recentConvs, icon: Phone, href: "/inbox" },
            { label: "Live automations", value: stats.activeAutomations, icon: Zap, href: "/workspaces" },
          ].map(({ label, value, icon: Icon, href }) => (
            <Link
              key={label}
              href={href}
              className="rounded-lg border border-gray-800 bg-gray-900 hover:border-gray-700 p-4 transition-colors"
            >
              <div className="flex items-center gap-1.5 text-gray-500 text-xs uppercase tracking-wider mb-2">
                <Icon size={11} />
                {label}
              </div>
              <p className="text-2xl font-semibold text-white">{value}</p>
            </Link>
          ))}
        </div>
      )}

      {/* Client list */}
      {workspaces.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Clients
            </h2>
            <Link href="/workspaces" className="text-xs text-indigo-400 hover:text-indigo-300">
              See all
            </Link>
          </div>
          <div className="rounded-lg border border-gray-800 bg-gray-900 overflow-hidden">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-gray-800">
                {workspaces.slice(0, 8).map((w) => {
                  const activeAgents = w.agents.filter((a) => a.status === "ACTIVE").length;
                  return (
                    <tr key={w.id} className="hover:bg-gray-800/40 transition-colors">
                      <td className="px-5 py-3">
                        <Link href={`/workspaces/${w.id}`} className="text-white font-medium hover:text-indigo-300">
                          {w.name}
                        </Link>
                      </td>
                      <td className="px-5 py-3 text-gray-500 text-xs">
                        {INDUSTRY_LABELS[w.industry] ?? w.industry}
                      </td>
                      <td className="px-5 py-3 text-xs">
                        {activeAgents > 0 ? (
                          <span className="flex items-center gap-1 text-green-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                            {activeAgents} live
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-yellow-500">
                            <Clock size={11} /> Setup needed
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-xs text-gray-500">
                        {w.automations.length} automation{w.automations.length !== 1 ? "s" : ""}
                      </td>
                      <td className="px-5 py-3 text-xs text-gray-500">
                        {w._count.conversations} convs
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Link
                          href={`/workspaces/${w.id}`}
                          className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 text-xs"
                        >
                          Open <ArrowRight size={11} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {workspaces.length === 0 && (
        <div className="rounded-lg border border-gray-800 bg-gray-900 p-12 text-center">
          <Bot size={36} className="text-gray-700 mx-auto mb-3" />
          <p className="text-gray-300 font-medium mb-1">No clients yet.</p>
          <p className="text-gray-500 text-sm mb-4">Use Quick Setup to onboard your first one.</p>
          <Link
            href="/setup"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Sparkles size={14} />
            Quick Setup
          </Link>
        </div>
      )}
    </div>
  );
}
