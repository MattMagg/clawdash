"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  MessageSquare,
  Clock,
  Activity,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Home", icon: Home },
  { href: "/sessions", label: "Sessions", icon: MessageSquare },
  { href: "/cron", label: "Cron", icon: Clock },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/system", label: "System", icon: Settings },
] as const;

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="group/sidebar flex h-full w-14 flex-col border-r border-zinc-800 bg-zinc-950 transition-all duration-200 hover:w-56">
      <nav className="flex flex-1 flex-col gap-1 px-2 py-4">
        {navItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group/item relative flex h-10 items-center gap-3 rounded-md px-2.5 text-sm font-medium transition-all duration-300",
                isActive
                  ? "bg-zinc-800/80 text-zinc-50 shadow-[0_0_15px_rgba(255,255,255,0.05)] ring-1 ring-white/10"
                  : "text-zinc-400 hover:bg-zinc-800/40 hover:text-zinc-200 hover:ring-1 hover:ring-inset hover:ring-white/5"
              )}
            >
              <item.icon className="h-5 w-5 shrink-0" />
              <span className="truncate opacity-0 transition-opacity duration-200 group-hover/sidebar:opacity-100">
                {item.label}
              </span>
              {/* Tooltip for collapsed state */}
              <span className="pointer-events-none absolute left-full ml-2 rounded-md bg-zinc-800 px-2 py-1 text-xs text-zinc-200 opacity-0 shadow-lg transition-opacity group-hover/sidebar:hidden group-hover:opacity-100">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
