import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Bot, MessageSquare, ArrowRight, Zap, Users, PlayCircle } from "lucide-react";
import WorkspaceForm from "@/components/workspaces/WorkspaceForm";
import DeleteWorkspaceButton from "@/components/workspaces/DeleteWorkspaceButton";
import { getWorkspace, updateWorkspace } from "@/lib/workspaces/actions";
import type { WorkspaceFormState } from "@/lib/workspaces/actions";

export default async function EditWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workspace = await getWorkspace(id);

  if (!workspace) notFound();

  // Bind the id to updateWorkspace so the form action matches the expected signature
  async function action(
    prev: WorkspaceFormState,
    fd: FormData
  ): Promise<WorkspaceFormState> {
    "use server";
    return updateWorkspace(id, prev, fd);
  }

  return (
    <div>
      <Link
        href="/workspaces"
        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 mb-4"
      >
        <ChevronLeft size={14} /> Back to workspaces
      </Link>

      <h1 className="text-2xl font-semibold text-white mb-1">
        {workspace.name}
      </h1>
      <p className="text-sm text-gray-500 mb-8">
        Created {new Date(workspace.createdAt).toLocaleDateString()}.
      </p>

      <div className="space-y-10 max-w-xl">
        <section>
          <Link
            href={`/workspaces/${workspace.id}/agents`}
            className="flex items-center justify-between rounded-lg border border-gray-800 bg-gray-900 hover:border-indigo-600 hover:bg-gray-800/60 p-4 transition-colors group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-950 rounded-md">
                <Bot size={18} className="text-indigo-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Agents</p>
                <p className="text-xs text-gray-500">
                  Create voice and chat agents for this client.
                </p>
              </div>
            </div>
            <ArrowRight
              size={16}
              className="text-gray-500 group-hover:text-indigo-400"
            />
          </Link>
        </section>

        <section>
          <Link
            href={`/workspaces/${workspace.id}/conversations`}
            className="flex items-center justify-between rounded-lg border border-gray-800 bg-gray-900 hover:border-indigo-600 hover:bg-gray-800/60 p-4 transition-colors group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-950 rounded-md">
                <MessageSquare size={18} className="text-indigo-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">Conversations</p>
                <p className="text-xs text-gray-500">
                  View call transcripts and WhatsApp sessions.
                </p>
              </div>
            </div>
            <ArrowRight size={16} className="text-gray-500 group-hover:text-indigo-400" />
          </Link>
        </section>

        {[
          { href: `/workspaces/${workspace.id}/automations`, icon: Zap,       label: "Automations",  desc: "Trigger actions when agents capture leads or book appointments." },
          { href: `/workspaces/${workspace.id}/customers`,   icon: Users,     label: "Customers",    desc: "Cross-channel customer memory — voice + WhatsApp, unified." },
          { href: `/workspaces/${workspace.id}/preview`,     icon: PlayCircle, label: "Live Preview", desc: "Chat with your deployed agent right here, no phone needed." },
        ].map(({ href, icon: Icon, label, desc }) => (
          <section key={href}>
            <Link
              href={href}
              className="flex items-center justify-between rounded-lg border border-gray-800 bg-gray-900 hover:border-indigo-600 hover:bg-gray-800/60 p-4 transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-950 rounded-md">
                  <Icon size={18} className="text-indigo-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">{label}</p>
                  <p className="text-xs text-gray-500">{desc}</p>
                </div>
              </div>
              <ArrowRight size={16} className="text-gray-500 group-hover:text-indigo-400" />
            </Link>
          </section>
        ))}

        <section>
          <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-4">
            Settings
          </h2>
          <WorkspaceForm
            initial={{
              name: workspace.name,
              slug: workspace.slug,
              industry: workspace.industry,
              plan: workspace.plan,
              n8nWebhookUrl: workspace.n8nWebhookUrl,
            }}
            action={action}
            submitLabel="Save Changes"
            successMessage="Workspace updated."
          />
        </section>

        <section>
          <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-4">
            Danger Zone
          </h2>
          <DeleteWorkspaceButton id={workspace.id} name={workspace.name} />
        </section>
      </div>
    </div>
  );
}
