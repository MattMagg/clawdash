"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Plus, Search, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

interface SessionOrigin {
  surface?: string;
  from?: string;
}

interface SessionRow {
  key: string;
  kind: string;
  label?: string;
  displayName?: string;
  derivedTitle?: string;
  channel?: string;
  origin?: SessionOrigin;
  updatedAt: number | null;
}

interface SessionSidebarProps {
  sessions: SessionRow[];
  isLoading?: boolean;
}

function formatRelativeTime(ms: number | null): string {
  if (!ms) return "—";
  const diff = Date.now() - ms;
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`;
  return `${Math.floor(diff / 86_400_000)}d`;
}

export function SessionSidebar({ sessions, isLoading }: SessionSidebarProps) {
  const [search, setSearch] = useState("");
  const pathname = usePathname();

  const filtered = useMemo(() => {
    let list = sessions;
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (s) =>
          (s.label ?? "").toLowerCase().includes(q) ||
          (s.derivedTitle ?? "").toLowerCase().includes(q) ||
          (s.displayName ?? "").toLowerCase().includes(q) ||
          s.key.toLowerCase().includes(q)
      );
    }
    // Sort by most recent
    return [...list].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  }, [sessions, search]);

  return (
    <div className="flex h-full w-full flex-col bg-zinc-950/50">
      <div className="flex flex-col gap-4 p-4 border-b border-zinc-900">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-200">Sessions</h2>
          <Link
            href="/sessions"
            className="flex h-8 items-center gap-1.5 rounded-md bg-zinc-800 px-3 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Chat
          </Link>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <Input
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 w-full bg-zinc-900/50 pl-8 text-xs border-zinc-800 placeholder:text-zinc-600 focus-visible:ring-1 focus-visible:ring-zinc-700"
          />
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="flex flex-col gap-0.5 p-2">
          {isLoading && (
            <div className="p-4 text-center text-xs text-zinc-500">
              Loading...
            </div>
          )}
          {!isLoading && filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-2 p-8 text-center text-zinc-500">
              <MessageSquare className="h-6 w-6 opacity-20" />
              <p className="text-xs">No sessions found</p>
            </div>
          )}
          {filtered.map((s) => {
            const isActive = pathname === `/sessions/${encodeURIComponent(s.key)}`;
            const title = s.label ?? s.derivedTitle ?? s.displayName ?? s.key;

            return (
              <Link
                key={s.key}
                href={`/sessions/${encodeURIComponent(s.key)}`}
                className={cn(
                  "group flex flex-col gap-1 rounded-md px-3 py-2 transition-all",
                  isActive
                    ? "bg-zinc-800/80"
                    : "hover:bg-zinc-800/40"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "truncate text-sm font-medium transition-colors",
                      isActive ? "text-zinc-50" : "text-zinc-300 group-hover:text-zinc-200"
                    )}
                  >
                    {title}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 text-[10px]",
                      isActive ? "text-zinc-400" : "text-zinc-600"
                    )}
                  >
                    {formatRelativeTime(s.updatedAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-xs text-zinc-500">
                    {s.origin?.surface ?? s.channel ?? s.key.split(":")[1] ?? "—"}
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "h-4 px-1 text-[9px] font-normal leading-none border-transparent bg-zinc-900",
                      s.kind === "direct" && "text-blue-400/80 bg-blue-950/30",
                      s.kind === "group" && "text-purple-400/80 bg-purple-950/30",
                      s.kind === "global" && "text-emerald-400/80 bg-emerald-950/30"
                    )}
                  >
                    {s.kind}
                  </Badge>
                </div>
              </Link>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
