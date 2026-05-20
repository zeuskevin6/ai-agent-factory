import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Phone } from "lucide-react";
import BusinessFieldsForm from "@/components/agents/BusinessFieldsForm";
import DeployAgentButton from "@/components/agents/DeployAgentButton";
import DeleteAgentButton from "@/components/agents/DeleteAgentButton";
import { getWorkspace } from "@/lib/workspaces/actions";
import {
  getAgent,
  updateAgent,
  type AgentFormState,
} from "@/lib/agents/actions";

const STATUS_STYLES: Record<string, string> = {
  DRAFT: "bg-gray-800 text-gray-300 border-gray-700",
  ACTIVE: "bg-emerald-950 text-emerald-300 border-emerald-900",
  PAUSED: "bg-amber-950 text-amber-300 border-amber-900",
  ARCHIVED: "bg-gray-900 text-gray-500 border-gray-800",
};

export default async function EditAgentPage({
  params,
}: {
  params: Promise<{ id: string; agentId: string }>;
}) {
  const { id: workspaceId, agentId } = await params;

  const workspace = await getWorkspace(workspaceId);
  if (!workspace) notFound();

  const agent = await getAgent(workspaceId, agentId);
  if (!agent) notFound();

  async function action(
    prev: AgentFormState,
    fd: FormData
  ): Promise<AgentFormState> {
    "use server";
    return updateAgent(workspaceId, agentId, prev, fd);
  }

  const voiceChannel = agent.channels.find((c) => c.kind === "VOICE");
  const isDeployed = Boolean(voiceChannel);
  const overrides = agent.overridesJson as Record<string, unknown>;

  return (
    <div>
      <Link
        href={`/workspaces/${workspaceId}/agents`}
        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 mb-4"
      >
        <ChevronLeft size={14} /> Agents
      </Link>

      <div className="flex items-start justify-between mb-1">
        <h1 className="text-2xl font-semibold text-white">{agent.name}</h1>
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
            STATUS_STYLES[agent.status] ?? STATUS_STYLES.DRAFT
          }`}
        >
          {agent.status}
        </span>
      </div>
      <p className="text-sm text-gray-500 mb-8">
        {agent.template.name} · created{" "}
        {new Date(agent.createdAt).toLocaleDateString()}
      </p>

      <div className="space-y-10 max-w-2xl">
        {/* Deploy panel */}
        <section className="rounded-lg border border-gray-800 bg-gray-900 p-5">
          <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-3">
            Deployment
          </h2>

          {isDeployed && voiceChannel ? (
            <div className="space-y-3 mb-4">
              <div className="flex items-center gap-2 text-sm text-gray-300">
                <Phone size={14} className="text-emerald-400" />
                Voice channel live · Vapi assistant{" "}
                <code className="px-1.5 py-0.5 bg-gray-800 rounded text-xs text-gray-300">
                  {voiceChannel.providerRef}
                </code>
              </div>
              <p className="text-xs text-gray-500">
                Redeploy after editing the business fields below to push your
                changes to Vapi.
              </p>
            </div>
          ) : (
            <p className="text-sm text-gray-400 mb-4">
              Not deployed yet. Click Deploy to provision a Vapi assistant
              with this agent&apos;s template and business details.
            </p>
          )}

          <DeployAgentButton
            workspaceId={workspaceId}
            agentId={agentId}
            label={isDeployed ? "Redeploy to Vapi" : "Deploy to Vapi"}
          />
        </section>

        {/* Edit form */}
        <section>
          <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-4">
            Business Details
          </h2>
          <BusinessFieldsForm
            spec={agent.spec}
            initialName={agent.name}
            initialFields={overrides}
            action={action}
            submitLabel="Save Changes"
            successMessage="Saved. Redeploy to push these changes to Vapi."
          />
        </section>

        {/* Danger zone */}
        <section>
          <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-4">
            Danger Zone
          </h2>
          <DeleteAgentButton
            workspaceId={workspaceId}
            agentId={agentId}
            name={agent.name}
          />
        </section>
      </div>
    </div>
  );
}
