import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";
import { listAutomations, AUTOMATION_TEMPLATES } from "@/lib/automations/actions";
import { getWorkspace } from "@/lib/workspaces/actions";
import AutomationToggle from "@/components/automations/AutomationToggle";
import InstallTemplateButton from "@/components/automations/InstallTemplateButton";
import { Zap, Plus, CheckCircle2, XCircle, Clock, ChevronRight } from "lucide-react";

const STATUS_STYLE = {
  ACTIVE:  "bg-green-900/40 text-green-400 border-green-800",
  DRAFT:   "bg-gray-800 text-gray-400 border-gray-700",
  PAUSED:  "bg-yellow-900/40 text-yellow-400 border-yellow-800",
};

const RUN_STYLE = {
  SUCCESS: { icon: CheckCircle2, color: "text-green-400" },
  PARTIAL: { icon: Clock,        color: "text-yellow-400" },
  FAILED:  { icon: XCircle,      color: "text-red-400" },
  PENDING: { icon: Clock,        color: "text-gray-400" },
};

function fmtDate(d: Date | string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
}

export default async function AutomationsPage({ params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const { id: workspaceId } = await params;
  const access = await assertWorkspaceAccess(userId, workspaceId);
  if (!access) redirect("/workspaces");

  const [workspace, automations] = await Promise.all([
    getWorkspace(workspaceId),
    listAutomations(workspaceId),
  ]);

  const industryTemplates = AUTOMATION_TEMPLATES.filter(
    (t) =>
      t.industry.includes(workspace?.industry ?? "OTHER") ||
      t.industry.includes("OTHER")
  );

  const installedKeys = new Set(automations.map((a) => a.templateKey).filter(Boolean));

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-white flex items-center gap-2">
            <Zap size={22} className="text-indigo-400" />
            Automations
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Trigger actions when the agent captures leads, books appointments, ends calls, and more.
          </p>
        </div>
        <Link
          href={`/workspaces/${workspaceId}/automations/new`}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Plus size={15} />
          New automation
        </Link>
      </div>

      {/* Active automations */}
      {automations.length > 0 && (
        <section className="mb-8">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
            Your automations ({automations.length})
          </h2>
          <div className="space-y-2">
            {automations.map((a) => {
              const lastRun = a.runs[0];
              const runInfo = lastRun ? RUN_STYLE[lastRun.status as keyof typeof RUN_STYLE] : null;
              const RunIcon = runInfo?.icon;
              return (
                <div
                  key={a.id}
                  className="flex items-center gap-4 rounded-lg border border-gray-800 bg-gray-900 px-4 py-3"
                >
                  <AutomationToggle
                    workspaceId={workspaceId}
                    automationId={a.id}
                    currentStatus={a.status}
                  />
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/workspaces/${workspaceId}/automations/${a.id}`}
                      className="text-white font-medium hover:text-indigo-300 truncate block"
                    >
                      {a.name}
                    </Link>
                    <p className="text-xs text-gray-500 truncate">{a.description}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-xs border shrink-0 ${STATUS_STYLE[a.status]}`}>
                    {a.status}
                  </span>
                  <div className="text-xs text-gray-500 shrink-0 text-right">
                    {lastRun && RunIcon ? (
                      <span className={`flex items-center gap-1 ${runInfo.color}`}>
                        <RunIcon size={11} />
                        {fmtDate(lastRun.ranAt)}
                      </span>
                    ) : (
                      <span className="text-gray-600">Never run</span>
                    )}
                    <span className="text-gray-600 block">{a._count.runs} runs total</span>
                  </div>
                  <Link
                    href={`/workspaces/${workspaceId}/automations/${a.id}`}
                    className="text-gray-600 hover:text-gray-400 shrink-0"
                  >
                    <ChevronRight size={16} />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Template library */}
      <section>
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
          Template library — one click to install
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {industryTemplates.map((tpl) => {
            const installed = installedKeys.has(tpl.key);
            return (
              <div
                key={tpl.key}
                className={`rounded-lg border p-4 ${
                  installed ? "border-green-900 bg-green-950/20" : "border-gray-800 bg-gray-900"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-medium text-sm">{tpl.name}</p>
                    <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
                      {tpl.description}
                    </p>
                    <span className="inline-block mt-2 text-xs text-indigo-400 font-mono bg-indigo-950/40 px-2 py-0.5 rounded">
                      ON: {tpl.trigger.replace(/_/g, " ")}
                    </span>
                  </div>
                  {installed ? (
                    <span className="shrink-0 flex items-center gap-1 text-xs text-green-400">
                      <CheckCircle2 size={13} /> Installed
                    </span>
                  ) : (
                    <InstallTemplateButton workspaceId={workspaceId} templateKey={tpl.key} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
