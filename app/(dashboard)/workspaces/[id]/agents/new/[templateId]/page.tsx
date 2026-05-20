import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import BusinessFieldsForm from "@/components/agents/BusinessFieldsForm";
import { getWorkspace } from "@/lib/workspaces/actions";
import {
  getTemplate,
  createAgent,
  type AgentFormState,
} from "@/lib/agents/actions";

export default async function NewAgentFormPage({
  params,
}: {
  params: Promise<{ id: string; templateId: string }>;
}) {
  const { id: workspaceId, templateId } = await params;

  const workspace = await getWorkspace(workspaceId);
  if (!workspace) notFound();

  const template = await getTemplate(workspaceId, templateId);
  if (!template) notFound();

  async function action(
    prev: AgentFormState,
    fd: FormData
  ): Promise<AgentFormState> {
    "use server";
    return createAgent(workspaceId, templateId, prev, fd);
  }

  // Seed the businessName field with the workspace name as a sensible default
  const initialFields: Record<string, string> = {
    businessName: workspace.name,
  };

  return (
    <div>
      <Link
        href={`/workspaces/${workspaceId}/agents/new`}
        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 mb-4"
      >
        <ChevronLeft size={14} /> Pick a different template
      </Link>

      <h1 className="text-2xl font-semibold text-white mb-1">
        New Agent · {template.name}
      </h1>
      <p className="text-sm text-gray-500 mb-8">
        Step 2 of 2 — fill in the business details. You can edit any of these
        later before deploying.
      </p>

      <BusinessFieldsForm
        spec={template.spec}
        initialFields={initialFields}
        action={action}
        submitLabel="Create Agent"
      />
    </div>
  );
}
