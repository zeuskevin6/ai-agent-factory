"use client";

import { useState, useRef, useEffect } from "react";
import { Send, Bot, User, Loader2, RefreshCw } from "lucide-react";

type Agent = { id: string; name: string };
type Message = { role: "user" | "assistant"; content: string };

export default function PreviewChat({
  agents,
  workspaceId,
}: {
  agents: Agent[];
  workspaceId: string;
}) {
  const [selectedAgent, setSelectedAgent] = useState(agents[0]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");

    const next: Message[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setLoading(true);

    try {
      const res = await fetch("/api/chat/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: selectedAgent.id,
          workspaceId,
          messages: next,
        }),
      });
      const data = await res.json();
      if (data.reply) {
        setMessages([...next, { role: "assistant", content: data.reply }]);
      } else {
        setMessages([...next, { role: "assistant", content: `Error: ${data.error}` }]);
      }
    } catch {
      setMessages([...next, { role: "assistant", content: "Network error. Try again." }]);
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setMessages([]);
    setInput("");
  }

  return (
    <div className="flex flex-col rounded-xl border border-gray-800 bg-gray-900 overflow-hidden h-[600px]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800 bg-gray-900">
        <div className="flex items-center gap-3">
          <Bot size={18} className="text-indigo-400" />
          <select
            value={selectedAgent.id}
            onChange={(e) => {
              const a = agents.find((a) => a.id === e.target.value);
              if (a) { setSelectedAgent(a); reset(); }
            }}
            className="bg-transparent text-white text-sm font-medium focus:outline-none cursor-pointer"
          >
            {agents.map((a) => (
              <option key={a.id} value={a.id} className="bg-gray-900">
                {a.name}
              </option>
            ))}
          </select>
          <span className="text-xs text-gray-500">· Preview mode</span>
        </div>
        <button
          onClick={reset}
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors"
        >
          <RefreshCw size={12} />
          Reset
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <Bot size={40} className="text-gray-700 mb-3" />
            <p className="text-gray-500 text-sm">Send a message to start the preview.</p>
            <p className="text-gray-600 text-xs mt-1">
              Try: "What are your hours?" or "I'd like to book an appointment."
            </p>
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}
          >
            <div
              className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
                m.role === "user" ? "bg-indigo-600" : "bg-gray-800"
              }`}
            >
              {m.role === "user" ? (
                <User size={13} className="text-white" />
              ) : (
                <Bot size={13} className="text-indigo-400" />
              )}
            </div>
            <div
              className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-800 text-gray-100"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex gap-3">
            <div className="shrink-0 w-7 h-7 rounded-full bg-gray-800 flex items-center justify-center">
              <Bot size={13} className="text-indigo-400" />
            </div>
            <div className="bg-gray-800 rounded-xl px-4 py-2.5">
              <Loader2 size={14} className="text-gray-400 animate-spin" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-4 py-3 border-t border-gray-800 flex gap-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
          placeholder="Type a message..."
          disabled={loading}
          className="flex-1 bg-gray-800 text-white placeholder-gray-500 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-600 disabled:opacity-50"
        />
        <button
          onClick={send}
          disabled={loading || !input.trim()}
          className="p-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 rounded-lg transition-colors"
        >
          <Send size={15} className="text-white" />
        </button>
      </div>
    </div>
  );
}
