import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ArrowRight } from "lucide-react";
import { getWorkspace } from "@/lib/workspaces/actions";
import { listAvailableTemplates } from "@/lib/agents/actions";

const INDUSTRY_LABELS: Record<string, string> = {
  DENTAL_CLINIC: "Dental",
  SALON_SPA: "Salon / Spa",
  LAW_FIRM: "Law Firm",
  REAL_ESTATE: "Real Estate",
  MEDICAL_PRACTICE: "Medical",
  ACCOUNTING_FIRM: "Accounting",
  SMALL_BUSINESS: "Small Business",
  OTHER: "Other",
};

export default async function NewAgentTemplatePickerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: workspaceId } = await params;
  const workspace = await getWorkspace(workspaceId);
  if (!workspace) notFound();

  const templates = await listAvailableTemplates(workspaceId);

  return (
    <div>
      <Link
        href={`/workspaces/${workspaceId}/agents`}
        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 mb-4"
      >
        <ChevronLeft size={14} /> Agents
      </Link>

      <h1 className="text-2xl font-semibold text-white mb-1">New Agent</h1>
      <p className="text-sm text-gray-500 mb-8">
        Step 1 of 2 — pick an industry template. Each template has its own
        prompts, tools, and business fields.
      </p>

      {templates.length === 0 ? (
        <div className="rounded-lg border border-amber-900 bg-amber-950/30 p-6 text-sm text-amber-200">
          <p className="font-medium mb-2">No templates are available yet.</p>
          <p className="text-amber-300/70">
            Run <code className="px-1.5 py-0.5 bg-amber-950 rounded">npm run db:seed</code> to
            populate the global templates (Dental, Salon, Law, Real Estate).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl">
          {templates.map((t) => (
            <Link
              key={t.id}
              href={`/workspaces/${workspaceId}/agents/new/${t.id}`}
              className="block rounded-lg border border-gray-800 bg-gray-900 hover:border-indigo-600 hover:bg-gray-800/60 transition-colors p-5 group"
            >
              <div className="flex items-start justify-between mb-2">
                <h3 className="text-white font-medium">{t.name}</h3>
                {t.isGlobal && (
                  <span className="text-[10px] uppercase tracking-wider text-indigo-400 bg-indigo-950 px-1.5 py-0.5 rounded">
                    Built-in
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 mb-4">
                {INDUSTRY_LABELS[t.industry] ?? t.industry} · v{t.version}
              </p>
              <span className="inline-flex items-center gap-1 text-xs text-indigo-400 group-hover:text-indigo-300 font-medium">
                Use this template <ArrowRight size={12} />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
