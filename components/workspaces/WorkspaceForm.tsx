"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { WorkspaceFormState } from "@/lib/workspaces/actions";
import { INDUSTRIES, PLANS } from "@/lib/workspaces/constants";

type Workspace = {
  id?: string;
  name?: string;
  slug?: string | null;
  industry?: string;
  plan?: string;
  n8nWebhookUrl?: string | null;
};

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

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white text-sm font-medium rounded-md transition-colors"
    >
      {pending ? "Saving…" : label}
    </button>
  );
}

export default function WorkspaceForm({
  initial,
  action,
  submitLabel,
  successMessage,
}: {
  initial?: Workspace;
  action: (state: WorkspaceFormState, fd: FormData) => Promise<WorkspaceFormState>;
  submitLabel: string;
  successMessage?: string;
}) {
  const [state, formAction] = useActionState<WorkspaceFormState, FormData>(
    action,
    {}
  );

  const showSuccess = Boolean(successMessage && state.success);

  return (
    <form action={formAction} className="space-y-5 max-w-xl">
      {/* Name */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          Client / Business name
        </label>
        <input
          name="name"
          defaultValue={initial?.name ?? ""}
          required
          placeholder="Bright Smile Dental"
          className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        {state.fieldErrors?.name && (
          <p className="mt-1 text-xs text-red-400">{state.fieldErrors.name}</p>
        )}
      </div>

      {/* Industry */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          Industry
        </label>
        <select
          name="industry"
          defaultValue={initial?.industry ?? "DENTAL_CLINIC"}
          className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {INDUSTRIES.map((i) => (
            <option key={i} value={i}>
              {INDUSTRY_LABELS[i] ?? i}
            </option>
          ))}
        </select>
        {state.fieldErrors?.industry && (
          <p className="mt-1 text-xs text-red-400">{state.fieldErrors.industry}</p>
        )}
      </div>

      {/* Plan */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          Plan
        </label>
        <select
          name="plan"
          defaultValue={initial?.plan ?? "FREE"}
          className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {PLANS.map((p) => (
            <option key={p} value={p}>
              {p.charAt(0) + p.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
      </div>

      {/* Slug (for client portal URL) */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          Client portal slug{" "}
          <span className="text-gray-500 font-normal">(optional)</span>
        </label>
        <input
          name="slug"
          defaultValue={initial?.slug ?? ""}
          placeholder="bright-smile-dental"
          pattern="[a-z0-9-]*"
          className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
        />
        <p className="mt-1.5 text-xs text-gray-500">
          Lowercase letters, numbers, hyphens. The client visits{" "}
          <span className="font-mono text-gray-400">/c/[slug]</span> to see their
          live dashboard.
        </p>
        {state.fieldErrors?.slug && (
          <p className="mt-1 text-xs text-red-400">{state.fieldErrors.slug}</p>
        )}
      </div>

      {/* n8n webhook URL */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          n8n webhook URL{" "}
          <span className="text-gray-500 font-normal">(optional)</span>
        </label>
        <input
          name="n8nWebhookUrl"
          defaultValue={initial?.n8nWebhookUrl ?? ""}
          placeholder="https://n8n.yourdomain.com/webhook/abc123"
          className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <p className="mt-1.5 text-xs text-gray-500">
          The n8n webhook this workspace fires booking, lead, and transfer
          events to. Leave blank if not configured yet.
        </p>
        {state.fieldErrors?.n8nWebhookUrl && (
          <p className="mt-1 text-xs text-red-400">
            {state.fieldErrors.n8nWebhookUrl}
          </p>
        )}
      </div>

      {state.error && (
        <div className="rounded-md border border-red-900 bg-red-950/50 px-3 py-2 text-sm text-red-300">
          {state.error}
        </div>
      )}

      {showSuccess && (
        <div className="rounded-md border border-emerald-900 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-300">
          {successMessage}
        </div>
      )}

      <div className="flex items-center gap-3 pt-2">
        <SubmitButton label={submitLabel} />
      </div>
    </form>
  );
}
