import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";
import { listCustomers } from "@/lib/customers/actions";
import { Users, Phone, Mail, ArrowRight } from "lucide-react";

function timeAgo(d: Date | string) {
  const secs = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (secs < 60) return "just now";
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  return `${Math.floor(secs / 86400)}d ago`;
}

export default async function CustomersPage({ params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const { id: workspaceId } = await params;
  const access = await assertWorkspaceAccess(userId, workspaceId);
  if (!access) redirect("/workspaces");

  const customers = await listCustomers(workspaceId);

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-white flex items-center gap-2">
            <Users size={22} className="text-indigo-400" />
            Customers
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Every person who has ever called or messaged this agent — unified across channels.
          </p>
        </div>
      </div>

      {customers.length === 0 ? (
        <div className="rounded-lg border border-gray-800 bg-gray-900 p-12 text-center">
          <Users size={32} className="text-gray-700 mx-auto mb-3" />
          <p className="text-gray-400 text-sm">No customers yet.</p>
          <p className="text-gray-600 text-xs mt-1">
            They appear here after the agent handles its first call or chat.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-gray-800 bg-gray-900 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800">
                <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium uppercase tracking-wider">Name</th>
                <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium uppercase tracking-wider">Contact</th>
                <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium uppercase tracking-wider">Tags</th>
                <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium uppercase tracking-wider">Conversations</th>
                <th className="px-5 py-3 text-left text-xs text-gray-500 font-medium uppercase tracking-wider">Last seen</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-gray-800/40 transition-colors">
                  <td className="px-5 py-3 font-medium text-white">
                    {c.name ?? <span className="text-gray-500 italic">Unknown</span>}
                  </td>
                  <td className="px-5 py-3">
                    <div className="space-y-0.5">
                      {c.phone && (
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                          <Phone size={11} /> {c.phone}
                        </div>
                      )}
                      {c.email && (
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                          <Mail size={11} /> {c.email}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap gap-1">
                      {c.tags.map((tag) => (
                        <span key={tag} className="px-1.5 py-0.5 bg-gray-800 text-gray-400 rounded text-xs">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-gray-400 text-sm">
                    {c._count.conversations}
                  </td>
                  <td className="px-5 py-3 text-gray-500 text-xs">
                    {timeAgo(c.lastSeenAt)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link
                      href={`/workspaces/${workspaceId}/customers/${c.id}`}
                      className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 text-xs"
                    >
                      View <ArrowRight size={11} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
