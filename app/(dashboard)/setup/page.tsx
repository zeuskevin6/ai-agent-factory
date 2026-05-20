import Link from "next/link";
import { ChevronLeft, Sparkles } from "lucide-react";
import QuickSetupForm from "@/components/setup/QuickSetupForm";

export default function QuickSetupPage() {
  return (
    <div className="max-w-xl mx-auto">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 mb-6"
      >
        <ChevronLeft size={14} /> Dashboard
      </Link>

      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-indigo-950/60 border border-indigo-900 mb-3">
          <Sparkles size={12} className="text-indigo-400" />
          <span className="text-[11px] uppercase tracking-wider text-indigo-300 font-medium">
            Quick Setup
          </span>
        </div>
        <h1 className="text-3xl font-semibold text-white mb-2">
          New client, new agent.
        </h1>
        <p className="text-sm text-gray-500">
          Three questions. About 30 seconds. The rest can wait.
        </p>
      </div>

      <QuickSetupForm />
    </div>
  );
}
