"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Layers,
  Sparkles,
  Inbox,
} from "lucide-react";

const NAV_ITEMS = [
  { label: "Today",       href: "/dashboard",  icon: LayoutDashboard },
  { label: "Quick Setup", href: "/setup",       icon: Sparkles, primary: true },
  { label: "Inbox",       href: "/inbox",       icon: Inbox },
  { label: "Clients",     href: "/workspaces",  icon: Building2 },
  { label: "Templates",   href: "/templates",   icon: Layers },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-56 flex flex-col bg-gray-900 border-r border-gray-800">
      {/* Logo */}
      <div className="px-5 py-4 border-b border-gray-800">
        <span className="text-sm font-bold text-white tracking-wide">
          Agent Factory
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map(({ label, href, icon: Icon, primary }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          const base = "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors";
          const activeClass = "bg-indigo-600 text-white";
          const primaryIdle = "text-indigo-200 bg-indigo-950/40 border border-indigo-900 hover:bg-indigo-900/40";
          const idleClass = "text-gray-400 hover:bg-gray-800 hover:text-gray-100";

          return (
            <Link
              key={href}
              href={href}
              className={`${base} ${active ? activeClass : primary ? primaryIdle : idleClass}`}
            >
              <Icon size={16} />
              {label}
            </Link>
          );
        })}

        {/* Per-workspace section hint */}
        <p className="px-3 pt-6 pb-1 text-[10px] uppercase tracking-wider text-gray-600 font-medium">
          Inside each client
        </p>
        <p className="px-3 text-[11px] text-gray-500 leading-relaxed">
          Agents · KB · Conversations
        </p>
        <p className="px-3 text-[11px] text-gray-500 leading-relaxed">
          Automations · Preview · Customers
        </p>
      </nav>

      {/* Footer hint */}
      <div className="px-4 py-3 border-t border-gray-800">
        <p className="text-[10px] text-gray-600 leading-relaxed">
          Each client gets their own portal at <span className="font-mono text-gray-500">/c/[their-slug]</span> — set the slug in workspace settings.
        </p>
        <span className="block text-[10px] text-gray-700 mt-2">Phase 1 · MVP</span>
      </div>
    </aside>
  );
}
