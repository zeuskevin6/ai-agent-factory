import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Phone, MessageSquare, Volume2 } from "lucide-react";
import { getWorkspace } from "@/lib/workspaces/actions";
import { getConversation } from "@/lib/conversations/actions";

const ROLE_STYLES: Record<string, string> = {
  USER: "bg-gray-800 text-gray-200 self-start",
  ASSISTANT: "bg-indigo-950 text-indigo-100 self-end",
  TOOL: "bg-amber-950/50 text-amber-200 self-start border border-amber-900/50",
  SYSTEM: "bg-gray-900 text-gray-500 self-start border border-gray-800",
};

const ROLE_LABELS: Record<string, string> = {
  USER: "Caller",
  ASSISTANT: "Agent",
  TOOL: "Tool",
  SYSTEM: "System",
};

export default async function ConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string; convId: string }>;
}) {
  const { id: workspaceId, convId } = await params;

  const workspace = await getWorkspace(workspaceId);
  if (!workspace) notFound();

  const conversation = await getConversation(workspaceId, convId);
  if (!conversation) notFound();

  const meta = conversation.metadata as Record<string, unknown>;
  const durationSec = typeof meta?.durationSec === "number" ? meta.durationSec : null;
  const fullTranscript = typeof meta?.transcript === "string" ? meta.transcript : null;

  return (
    <div>
      <Link
        href={`/workspaces/${workspaceId}/conversations`}
        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 mb-4"
      >
        <ChevronLeft size={14} /> Conversations
      </Link>

      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          {conversation.channel === "VOICE" ? (
            <Phone size={18} className="text-indigo-400" />
          ) : (
            <MessageSquare size={18} className="text-emerald-400" />
          )}
          <h1 className="text-2xl font-semibold text-white">
            {conversation.channel === "VOICE" ? "Voice Call" : "WhatsApp Session"}
          </h1>
        </div>
        <p className="text-sm text-gray-500">
          {conversation.agent.name} ·{" "}
          {new Date(conversation.startedAt).toLocaleString()}{" "}
          {durationSec !== null && `· ${Math.floor(durationSec / 60)}m ${durationSec % 60}s`}
        </p>
      </div>

      <div className="space-y-8 max-w-3xl">
        {/* Summary */}
        {conversation.summary && (
          <section className="rounded-lg border border-gray-800 bg-gray-900 p-5">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Summary
            </h2>
            <p className="text-sm text-gray-200">{conversation.summary}</p>
          </section>
        )}

        {/* Raw transcript from Vapi end-of-call report */}
        {fullTranscript && (
          <section className="rounded-lg border border-gray-800 bg-gray-900 p-5">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Full Transcript
            </h2>
            <pre className="text-xs text-gray-300 whitespace-pre-wrap leading-relaxed font-mono">
              {fullTranscript}
            </pre>
          </section>
        )}

        {/* Message-by-message view (from persisted Message rows) */}
        {conversation.messages.length > 0 && (
          <section>
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Messages
            </h2>
            <div className="flex flex-col gap-2">
              {conversation.messages.map((msg) => (
                <div key={msg.id} className="flex flex-col gap-1">
                  <span className="text-[10px] text-gray-600 px-1">
                    {ROLE_LABELS[msg.role] ?? msg.role} ·{" "}
                    {new Date(msg.ts).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </span>
                  <div
                    className={`rounded-lg px-4 py-2.5 text-sm max-w-xl ${
                      ROLE_STYLES[msg.role] ?? ROLE_STYLES.USER
                    }`}
                  >
                    {msg.content}

                    {/* Tool call details */}
                    {msg.toolCallsJson && (
                      <details className="mt-2">
                        <summary className="text-xs text-amber-400 cursor-pointer">
                          Tool call details
                        </summary>
                        <pre className="mt-1 text-[10px] text-amber-200/70 whitespace-pre-wrap overflow-auto">
                          {JSON.stringify(msg.toolCallsJson, null, 2)}
                        </pre>
                      </details>
                    )}

                    {/* Audio playback */}
                    {msg.audioUrl && (
                      <div className="mt-2 flex items-center gap-1.5">
                        <Volume2 size={12} className="text-indigo-400" />
                        <audio
                          controls
                          src={msg.audioUrl}
                          className="h-7 w-48"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Empty state */}
        {!fullTranscript && conversation.messages.length === 0 && (
          <div className="rounded-lg border border-gray-800 bg-gray-900 p-8 text-center">
            <p className="text-gray-500 text-sm">
              No transcript or messages for this conversation yet.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
