import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";

const INDUSTRY_LABELS: Record<string, string> = {
  DENTAL_CLINIC: "Dental Clinic",
  SALON_SPA: "Salon / Spa",
  LAW_FIRM: "Law Firm",
  REAL_ESTATE: "Real Estate",
  MEDICAL_PRACTICE: "Medical Practice",
  ACCOUNTING_FIRM: "Accounting Firm",
  SMALL_BUSINESS: "Small Business",
  OTHER: "Other",
};

const TOOL_LABELS: Record<string, string> = {
  search_knowledge: "KB Search",
  book_appointment: "Book",
  reschedule_appointment: "Reschedule",
  cancel_appointment: "Cancel",
  transfer_call: "Transfer",
  capture_lead: "Lead Capture",
  check_availability: "Availability",
  send_summary: "Send Summary",
};

export default async function TemplatesPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const templates = await db.template.findMany({
    where: { isGlobal: true },
    orderBy: { name: "asc" },
  });

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-white">Templates</h1>
        <p className="text-sm text-gray-500 mt-1">
          Global industry templates. When you create an agent, you pick one of
          these and fill in your client&apos;s business details.
          {templates.length === 0 && (
            <span className="ml-2 text-amber-400">
              No templates found — run{" "}
              <code className="px-1.5 py-0.5 bg-gray-800 rounded text-xs">
                npm run db:seed
              </code>{" "}
              to populate them.
            </span>
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {templates.map((t) => {
          const spec = t.specJson as {
            tools?: string[];
            systemPromptBlocks?: string[];
            businessFields?: Array<{ key: string; label: string }>;
          };

          return (
            <div
              key={t.id}
              className="rounded-lg border border-gray-800 bg-gray-900 p-5 flex flex-col gap-4"
            >
              {/* Header */}
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-white font-medium">{t.name}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {INDUSTRY_LABELS[t.industry] ?? t.industry} · v{t.version}
                  </p>
                </div>
                <span className="text-[10px] uppercase tracking-wider text-indigo-400 bg-indigo-950 px-1.5 py-0.5 rounded">
                  Built-in
                </span>
              </div>

              {/* Tools */}
              {spec.tools && spec.tools.length > 0 && (
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-gray-600 mb-1.5">
                    Tools enabled
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {spec.tools.map((tool) => (
                      <span
                        key={tool}
                        className="px-2 py-0.5 bg-gray-800 border border-gray-700 rounded text-xs text-gray-300"
                      >
                        {TOOL_LABELS[tool] ?? tool}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Business fields */}
              {spec.businessFields && spec.businessFields.length > 0 && (
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-gray-600 mb-1.5">
                    Onboarding fields ({spec.businessFields.length})
                  </p>
                  <p className="text-xs text-gray-500">
                    {spec.businessFields.map((f) => f.label).join(", ")}
                  </p>
                </div>
              )}

              {/* Prompt blocks */}
              {spec.systemPromptBlocks && (
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-gray-600 mb-1.5">
                    Prompt blocks
                  </p>
                  <p className="text-xs text-gray-500">
                    {spec.systemPromptBlocks.join(" → ")}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
