"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { createAutomationFromTemplate } from "@/lib/automations/actions";
import { Plus, Loader2 } from "lucide-react";

export default function InstallTemplateButton({
  workspaceId,
  templateKey,
}: {
  workspaceId: string;
  templateKey: string;
}) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function install() {
    startTransition(async () => {
      await createAutomationFromTemplate(workspaceId, templateKey);
      router.refresh();
    });
  }

  return (
    <button
      onClick={install}
      disabled={pending}
      className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-md text-xs font-medium transition-colors"
    >
      {pending ? <Loader2 size={11} className="animate-spin" /> : <Plus size={11} />}
      Install
    </button>
  );
}
