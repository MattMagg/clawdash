"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { EmptyState } from "@/components/ui/empty-state";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

interface SessionOrigin {
  label?: string;
  provider?: string;
  surface?: string;
  chatType?: string;
  from?: string;
  to?: string;
}

interface SessionRow {
  key: string;
  kind: string;
  label?: string;
  displayName?: string;
  derivedTitle?: string;
  lastMessagePreview?: string;
  channel?: string;
  subject?: string;
  chatType?: string;
  origin?: SessionOrigin;
  updatedAt: number | null;
  sessionId?: string;
  spawnedBy?: string;
  spawnDepth?: number;
  thinkingLevel?: string;
  modelProvider?: string;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  contextTokens?: number;
}

interface Agent {
  id: string;
  name?: string;
  emoji?: string;
}

interface SessionListProps {
  sessions: SessionRow[];
  agents: Agent[];
  isLoading?: boolean;
  initialAgentFilter?: string;
}

const PAGE_SIZE = 50;

function formatRelativeTime(ms: number | null): string {
  if (!ms) return "—";
  const diff = Date.now() - ms;
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

function formatTokens(n?: number): string {
  if (n == null) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export function SessionList({ sessions, agents, isLoading, initialAgentFilter }: SessionListProps) {
  const [agentFilter, setAgentFilter] = useState<string>(initialAgentFilter ?? "all");
  const [prevInitialAgentFilter, setPrevInitialAgentFilter] = useState<string | undefined>(initialAgentFilter);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  if (initialAgentFilter !== prevInitialAgentFilter) {
    setPrevInitialAgentFilter(initialAgentFilter);
    setAgentFilter(initialAgentFilter ?? "all");
    setPage(0);
  }

  const filtered = useMemo(() => {
    let list = sessions;
    if (agentFilter !== "all") {
      list = list.filter((s) => {
        // Match by origin surface/from or by channel containing agent id
        const originFrom = s.origin?.from ?? "";
        return (
          originFrom.includes(agentFilter) ||
          (s.channel ?? "").includes(agentFilter)
        );
      });
    }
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
    return list;
  }, [sessions, agentFilter, search]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-4">
      {/* Filters */}
      <div className="flex items-center gap-3">
        <select
          value={agentFilter}
          onChange={(e) => {
            setAgentFilter(e.target.value);
            setPage(0);
          }}
          className="h-9 rounded-md border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-200 outline-none focus:ring-1 focus:ring-zinc-600"
        >
          <option value="all">All Agents</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.emoji ? `${a.emoji} ` : ""}{a.name ?? a.id}
            </option>
          ))}
        </select>
        <Input
          placeholder="Search sessions..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          className="max-w-xs bg-zinc-900 border-zinc-700 text-zinc-200 placeholder:text-zinc-500"
        />
        <span className="ml-auto text-xs text-zinc-500">
          {filtered.length} session{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Table */}
      <ScrollArea className="rounded-md border border-zinc-800">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-800 bg-zinc-900/50">
              <th className="px-3 py-2 text-left font-medium text-zinc-400">Label</th>
              <th className="px-3 py-2 text-left font-medium text-zinc-400">Kind</th>
              <th className="px-3 py-2 text-left font-medium text-zinc-400">Model</th>
              <th className="px-3 py-2 text-right font-medium text-zinc-400">Tokens</th>
              <th className="px-3 py-2 text-right font-medium text-zinc-400">Last Activity</th>
              <th className="px-3 py-2 text-left font-medium text-zinc-400">Origin</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-zinc-500">
                  Loading sessions...
                </td>
              </tr>
            )}
            {!isLoading && paged.length === 0 && (
              <tr>
                <td colSpan={6} className="p-4">
                  <EmptyState
                    icon={Inbox}
                    title="No sessions found"
                    description="There are no active sessions matching your current filters."
                    className="border-none bg-transparent min-h-[300px]"
                  />
                </td>
              </tr>
            )}
            {paged.map((s) => (
              <tr
                key={s.key}
                className="group border-b border-zinc-800/50 transition-all hover:bg-zinc-800/40 border-l-[3px] border-l-transparent hover:border-l-zinc-500"
              >
                <td className="px-3 py-2">
                  <Link
                    href={`/sessions/${encodeURIComponent(s.key)}`}
                    className="text-zinc-200 hover:text-zinc-50 hover:underline"
                  >
                    {s.label ?? s.derivedTitle ?? s.displayName ?? s.key}
                  </Link>
                  {s.spawnedBy && (
                    <Link
                      href={`/sessions/${encodeURIComponent(s.spawnedBy)}`}
                      className="ml-2 text-xs text-zinc-500 hover:text-zinc-400"
                      title={`Spawned by ${s.spawnedBy}`}
                    >
                      ↳ parent
                    </Link>
                  )}
                </td>
                <td className="px-3 py-2">
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-xs",
                      s.kind === "direct" && "border-blue-700 text-blue-400",
                      s.kind === "group" && "border-purple-700 text-purple-400",
                      s.kind === "global" && "border-emerald-700 text-emerald-400",
                      s.kind === "unknown" && "border-zinc-700 text-zinc-500"
                    )}
                  >
                    {s.kind}
                  </Badge>
                </td>
                <td className="px-3 py-2 text-zinc-400 text-xs">
                  {s.model ?? "—"}
                </td>
                <td className="px-3 py-2 text-right text-zinc-400 tabular-nums text-xs">
                  {formatTokens(s.totalTokens)}
                </td>
                <td className="px-3 py-2 text-right text-zinc-500 text-xs">
                  {formatRelativeTime(s.updatedAt)}
                </td>
                <td className="px-3 py-2 text-zinc-500 text-xs">
                  {s.origin?.surface ?? s.channel ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollArea>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-zinc-500">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="rounded px-2 py-1 hover:bg-zinc-800 disabled:opacity-30"
          >
            Previous
          </button>
          <span>
            Page {page + 1} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
            className="rounded px-2 py-1 hover:bg-zinc-800 disabled:opacity-30"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
