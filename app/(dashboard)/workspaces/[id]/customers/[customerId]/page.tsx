import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect, notFound } from "next/navigation";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";
import { getCustomer } from "@/lib/customers/actions";
import { Phone, Mail, MessageSquare, User, ArrowLeft, Tag, CheckCircle2, XCircle } from "lucide-react";

const CHANNEL_ICON = { VOICE: Phone, WHATSAPP: MessageSquare };

const OUTCOME_STYLES: Record<string, { label: string; class: string }> = {
  BOOKED:        { label: "Booked",    class: "bg-green-900/40 text-green-400 border-green-800" },
  LEAD_CAPTURED: { label: "Lead",      class: "bg-blue-900/40 text-blue-400 border-blue-800" },
  TRANSFERRED:   { label: "Transfer",  class: "bg-purple-900/40 text-purple-400 border-purple-800" },
  RESOLVED:      { label: "Resolved",  class: "bg-gray-800 text-gray-300 border-gray-700" },
  MISSED:        { label: "Missed",    class: "bg-red-900/40 text-red-400 border-red-800" },
  ABANDONED:     { label: "Abandoned", class: "bg-yellow-900/40 text-yellow-400 border-yellow-800" },
  OTHER:         { label: "Other",     class: "bg-gray-800 text-gray-400 border-gray-700" },
};

function fmt(d: Date | string | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("en", {
    month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(new Date(d));
}

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string; customerId: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const { id: workspaceId, customerId } = await params;
  const access = await assertWorkspaceAccess(userId, workspaceId);
  if (!access) redirect("/workspaces");

  const customer = await getCustomer(workspaceId, customerId);
  if (!customer) notFound();

  const totalConvs = customer.conversations.length;
  const booked = customer.conversations.filter((c) => c.outcome === "BOOKED").length;

  return (
    <div className="max-w-3xl">
      <Link
        href={`/workspaces/${workspaceId}/customers`}
        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300 mb-4"
      >
        <ArrowLeft size={12} /> Back to customers
      </Link>

      {/* Identity */}
      <div className="rounded-xl border border-gray-800 bg-gray-900 p-6 mb-6">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-12 h-12 rounded-full bg-indigo-950 flex items-center justify-center">
            <User size={20} className="text-indigo-400" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-white">
              {customer.name ?? <span className="text-gray-500 italic">Unnamed customer</span>}
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              First seen {fmt(customer.firstSeenAt)} · Last seen {fmt(customer.lastSeenAt)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {customer.phone && (
            <div className="flex items-center gap-2 text-sm text-gray-300">
              <Phone size={13} className="text-gray-500" />
              {customer.phone}
            </div>
          )}
          {customer.email && (
            <div className="flex items-center gap-2 text-sm text-gray-300">
              <Mail size={13} className="text-gray-500" />
              {customer.email}
            </div>
          )}
          {customer.whatsappId && (
            <div className="flex items-center gap-2 text-sm text-gray-300">
              <MessageSquare size={13} className="text-gray-500" />
              {customer.whatsappId}
            </div>
          )}
        </div>

        {customer.tags.length > 0 && (
          <div className="flex items-center gap-2 mt-4 flex-wrap">
            <Tag size={11} className="text-gray-500" />
            {customer.tags.map((tag) => (
              <span key={tag} className="px-2 py-0.5 bg-gray-800 text-gray-400 rounded text-xs">
                {tag}
              </span>
            ))}
          </div>
        )}

        {customer.notes && (
          <p className="mt-4 text-sm text-gray-400 italic border-t border-gray-800 pt-3">
            {customer.notes}
          </p>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="rounded-lg border border-gray-800 bg-gray-900 p-4">
          <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Conversations</p>
          <p className="text-2xl font-semibold text-white">{totalConvs}</p>
        </div>
        <div className="rounded-lg border border-gray-800 bg-gray-900 p-4">
          <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Bookings</p>
          <p className="text-2xl font-semibold text-green-400">{booked}</p>
        </div>
        <div className="rounded-lg border border-gray-800 bg-gray-900 p-4">
          <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Tags</p>
          <p className="text-2xl font-semibold text-white">{customer.tags.length}</p>
        </div>
      </div>

      {/* Conversation history */}
      <section>
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
          Conversation history ({totalConvs})
        </h2>
        {customer.conversations.length === 0 ? (
          <div className="rounded-lg border border-gray-800 bg-gray-900 p-8 text-center">
            <p className="text-gray-500 text-sm">No conversations yet.</p>
          </div>
        ) : (
          <div className="rounded-lg border border-gray-800 bg-gray-900 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium">Channel</th>
                  <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium">When</th>
                  <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium">Agent</th>
                  <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium">Outcome</th>
                  <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium w-1/2">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {customer.conversations.map((c) => {
                  const ChannelIcon = CHANNEL_ICON[c.channel] ?? MessageSquare;
                  const outcome = c.outcome ? OUTCOME_STYLES[c.outcome] : null;
                  return (
                    <tr key={c.id} className="hover:bg-gray-800/40 transition-colors">
                      <td className="px-5 py-3">
                        <span className="flex items-center gap-1.5 text-gray-400 text-xs">
                          <ChannelIcon size={12} />
                          {c.channel === "VOICE" ? "Voice" : "WhatsApp"}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-gray-400 text-xs whitespace-nowrap">
                        {fmt(c.startedAt)}
                      </td>
                      <td className="px-5 py-3 text-gray-400 text-xs">{c.agent.name}</td>
                      <td className="px-5 py-3">
                        {outcome ? (
                          <span className={`px-2 py-0.5 rounded text-xs border ${outcome.class}`}>
                            {outcome.label}
                          </span>
                        ) : <span className="text-gray-600 text-xs">—</span>}
                      </td>
                      <td className="px-5 py-3 text-gray-400 text-xs">
                        <Link
                          href={`/workspaces/${workspaceId}/conversations/${c.id}`}
                          className="hover:text-indigo-300 line-clamp-2"
                        >
                          {c.summary ?? "View transcript →"}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
