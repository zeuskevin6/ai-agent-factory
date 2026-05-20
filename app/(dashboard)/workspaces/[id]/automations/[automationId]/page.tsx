import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect, notFound } from "next/navigation";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";
import { getAutomation } from "@/lib/automations/actions";
import { CheckCircle2, XCircle, Clock, ArrowLeft } from "lucide-react";
import AutomationToggle from "@/components/automations/AutomationToggle";

const RUN_STYLE = {
  SUCCESS: { icon: CheckCircle2, color: "text-green-400", bg: "bg-green-900/30" },
  PARTIAL: { icon: Clock,        color: "text-yellow-400", bg: "bg-yellow-900/30" },
  FAILED:  { icon: XCircle,      color: "text-red-400",   bg: "bg-red-900/30" },
  PENDING: { icon: Clock,        color: "text-gray-400",  bg: "bg-gray-800" },
};

function fmt(d: Date | string) {
  return new Intl.DateTimeFormat("en", {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).format(new Date(d));
}

export default async function AutomationDetailPage({
  params,
}: {
  params: Promise<{ id: string; automationId: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const { id: workspaceId, automationId } = await params;
  const access = await assertWorkspaceAccess(userId, workspaceId);
  if (!access) redirect("/workspaces");

  const automation = await getAutomation(workspaceId, automationId);
  if (!automation) notFound();

  const actions = (automation.actions as unknown as { type: string; label?: string; config: Record<string, unknown> }[]) ?? [];

  return (
    <div className="max-w-3xl">
      <Link
        href={`/workspaces/${workspaceId}/automations`}
        className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 mb-4"
      >
        <ArrowLeft size={12} /> Back to automations
      </Link>

      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">{automation.name}</h1>
          {automation.description && (
            <p className="text-sm text-gray-500 mt-1">{automation.description}</p>
          )}
        </div>
        <AutomationToggle
          workspaceId={workspaceId}
          automationId={automationId}
          currentStatus={automation.status}
        />
      </div>

      {/* Trigger + Actions */}
      <section className="mb-8">
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Flow</h2>
        <div className="space-y-2">
          {/* Trigger */}
          <div className="rounded-lg border border-indigo-800 bg-indigo-950/30 px-4 py-3">
            <span className="text-xs text-indigo-400 font-semibold uppercase tracking-wider">Trigger</span>
            <p className="text-white font-medium mt-0.5">
              {automation.triggerType.replace(/_/g, " ")}
            </p>
          </div>
          {/* Arrow */}
          <div className="pl-6 text-gray-700 text-lg">↓</div>
          {/* Action steps */}
          {actions.map((action, i) => (
            <div key={i} className="rounded-lg border border-gray-800 bg-gray-900 px-4 py-3">
              <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider">
                Step {i + 1} · {action.type.replace(/_/g, " ")}
              </span>
              {action.label && (
                <p className="text-white font-medium mt-0.5">{action.label}</p>
              )}
              <pre className="mt-2 text-xs text-gray-400 bg-gray-800/50 rounded p-2 overflow-x-auto">
                {JSON.stringify(action.config, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      </section>

      {/* Run history */}
      <section>
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
          Run history ({automation._count?.runs ?? 0} total, last 20)
        </h2>
        {automation.runs.length === 0 ? (
          <div className="rounded-lg border border-gray-800 bg-gray-900 p-8 text-center">
            <p className="text-gray-500 text-sm">No runs yet. Activate the automation to start.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {automation.runs.map((run) => {
              const style = RUN_STYLE[run.status as keyof typeof RUN_STYLE] ?? RUN_STYLE.PENDING;
              const Icon = style.icon;
              return (
                <div
                  key={run.id}
                  className={`flex items-center gap-3 rounded-lg border border-gray-800 px-4 py-3 ${style.bg}`}
                >
                  <Icon size={15} className={style.color} />
                  <div className="flex-1">
                    <span className={`text-sm font-medium ${style.color}`}>{run.status}</span>
                    {run.error && (
                      <p className="text-xs text-red-400 mt-0.5">{run.error}</p>
                    )}
                  </div>
                  <div className="text-xs text-gray-500 text-right">
                    <p>{fmt(run.ranAt)}</p>
                    {run.durationMs && <p>{run.durationMs}ms</p>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
