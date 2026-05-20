"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Sparkles, Smile, Scale, Building2, Scissors } from "lucide-react";
import { quickSetup, type QuickSetupState } from "@/lib/setup/actions";

type Industry = "DENTAL_CLINIC" | "SALON_SPA" | "LAW_FIRM" | "REAL_ESTATE";

const INDUSTRIES: Array<{
  key: Industry;
  label: string;
  icon: typeof Smile;
  hint: string;
}> = [
  { key: "DENTAL_CLINIC", label: "Dental Clinic", icon: Smile, hint: "Bookings, FAQs, emergency triage" },
  { key: "SALON_SPA", label: "Salon / Spa", icon: Scissors, hint: "Bookings with specific stylists" },
  { key: "LAW_FIRM", label: "Law Firm", icon: Scale, hint: "Intake + consultation scheduling" },
  { key: "REAL_ESTATE", label: "Real Estate", icon: Building2, hint: "Lead capture + property inquiries" },
];

function inputClass() {
  return "w-full px-4 py-2.5 bg-gray-900 border border-gray-700 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500";
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center justify-center gap-2 w-full px-5 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-md transition-colors"
    >
      {pending ? (
        "Setting up…"
      ) : (
        <>
          <Sparkles size={16} />
          Create Agent
        </>
      )}
    </button>
  );
}

export default function QuickSetupForm() {
  const [state, formAction] = useActionState<QuickSetupState, FormData>(
    quickSetup,
    {}
  );
  const [industry, setIndustry] = useState<Industry | null>(null);

  return (
    <form action={formAction} className="space-y-7">
      {/* Step 1: Business name */}
      <div>
        <label className="block text-sm font-medium text-white mb-2">
          1 · What&apos;s the business called?
        </label>
        <input
          name="businessName"
          required
          placeholder="Bright Smile Dental"
          className={inputClass()}
          autoFocus
        />
        {state.fieldErrors?.businessName && (
          <p className="mt-1 text-xs text-red-400">
            {state.fieldErrors.businessName}
          </p>
        )}
      </div>

      {/* Step 2: Business type */}
      <div>
        <label className="block text-sm font-medium text-white mb-2">
          2 · What kind of business?
        </label>
        <div className="grid grid-cols-2 gap-2">
          {INDUSTRIES.map(({ key, label, icon: Icon, hint }) => {
            const active = industry === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setIndustry(key)}
                className={`flex items-start gap-3 p-3.5 rounded-md border text-left transition-colors ${
                  active
                    ? "border-indigo-500 bg-indigo-950/40"
                    : "border-gray-700 bg-gray-900 hover:border-gray-600 hover:bg-gray-800/50"
                }`}
              >
                <Icon
                  size={18}
                  className={active ? "text-indigo-300 mt-0.5" : "text-gray-400 mt-0.5"}
                />
                <div>
                  <p
                    className={`text-sm font-medium ${
                      active ? "text-white" : "text-gray-200"
                    }`}
                  >
                    {label}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-0.5">{hint}</p>
                </div>
              </button>
            );
          })}
        </div>
        <input type="hidden" name="industry" value={industry ?? ""} />
        {state.fieldErrors?.industry && (
          <p className="mt-1 text-xs text-red-400">
            {state.fieldErrors.industry}
          </p>
        )}
      </div>

      {/* Step 3: Transfer number */}
      <div>
        <label className="block text-sm font-medium text-white mb-2">
          3 · Where should the agent transfer calls?
        </label>
        <input
          name="transferNumber"
          type="tel"
          required
          placeholder="+1 (555) 123-4567"
          className={inputClass()}
        />
        <p className="mt-1.5 text-xs text-gray-500">
          The phone number the agent dials when it needs to hand off to a
          human (the owner or front desk).
        </p>
        {state.fieldErrors?.transferNumber && (
          <p className="mt-1 text-xs text-red-400">
            {state.fieldErrors.transferNumber}
          </p>
        )}
      </div>

      {state.error && (
        <div className="rounded-md border border-red-900 bg-red-950/50 px-3 py-2 text-sm text-red-300">
          {state.error}
        </div>
      )}

      <div className="pt-2">
        <SubmitButton />
        <p className="mt-3 text-xs text-gray-500 text-center">
          You can add hours, services, and a knowledge base on the next screen.
        </p>
      </div>
    </form>
  );
}
