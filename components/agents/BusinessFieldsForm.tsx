"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { TemplateSpec } from "@/lib/templates/spec";
import type { AgentFormState } from "@/lib/agents/actions";

type Field = TemplateSpec["businessFields"][number];

function inputClass() {
  return "w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500";
}

function renderField(field: Field, defaultValue: string, error?: string) {
  const id = `field_${field.key}`;
  const common = {
    id,
    name: id,
    defaultValue,
    required: field.required,
    placeholder: field.placeholder,
    className: inputClass(),
  };

  let control: React.ReactNode;
  switch (field.type) {
    case "textarea":
    case "list":
      control = <textarea {...common} rows={field.type === "list" ? 5 : 3} />;
      break;
    case "phone":
      control = <input type="tel" {...common} />;
      break;
    case "url":
      control = <input type="url" {...common} />;
      break;
    case "time_range":
    case "text":
    default:
      control = <input type="text" {...common} />;
  }

  return (
    <div key={field.key}>
      <label htmlFor={id} className="block text-sm font-medium text-gray-300 mb-1.5">
        {field.label}
        {!field.required && (
          <span className="text-gray-500 font-normal"> (optional)</span>
        )}
      </label>
      {control}
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}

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

export default function BusinessFieldsForm({
  spec,
  initialName,
  initialFields,
  action,
  submitLabel,
  successMessage,
}: {
  spec: TemplateSpec;
  initialName?: string;
  initialFields?: Record<string, unknown>;
  action: (state: AgentFormState, fd: FormData) => Promise<AgentFormState>;
  submitLabel: string;
  successMessage?: string;
}) {
  const [state, formAction] = useActionState<AgentFormState, FormData>(action, {});

  const showSuccess = Boolean(successMessage && state.success);

  return (
    <form action={formAction} className="space-y-5 max-w-2xl">
      <div>
        <label htmlFor="name" className="block text-sm font-medium text-gray-300 mb-1.5">
          Agent name
        </label>
        <input
          id="name"
          name="name"
          defaultValue={initialName ?? ""}
          required
          placeholder="Front Desk Receptionist"
          className={inputClass()}
        />
        {state.fieldErrors?.name && (
          <p className="mt-1 text-xs text-red-400">{state.fieldErrors.name}</p>
        )}
        <p className="mt-1.5 text-xs text-gray-500">
          A short name for this agent. Only visible to you in the dashboard.
        </p>
      </div>

      <div className="border-t border-gray-800 pt-5 space-y-5">
        <p className="text-sm text-gray-400">
          Fill in the business details below. These values are merged into the
          agent&apos;s system prompt at deploy time.
        </p>

        {spec.businessFields.map((field) => {
          const initial =
            initialFields && typeof initialFields[field.key] === "string"
              ? (initialFields[field.key] as string)
              : "";
          return renderField(field, initial, state.fieldErrors?.[field.key]);
        })}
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

      <div className="pt-2">
        <SubmitButton label={submitLabel} />
      </div>
    </form>
  );
}
