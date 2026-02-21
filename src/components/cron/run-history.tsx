"use client";

import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import Link from "next/link";

interface RunHistoryProps {
  jobId: string;
  onClose: () => void;
}

function formatTimestamp(ms: number): string {
  return new Date(ms).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatDuration(ms: number | undefined | null): string {
  if (!ms) return "\u2014";
  if (ms < 1_000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1_000).toFixed(1)}s`;
  return `${(ms / 60_000).toFixed(1)}m`;
}

function StatusBadge({ status }: { status?: string }) {
  return (
    <Badge
      className={cn(
        "text-[10px]",
        status === "ok" &&
          "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
        status === "error" && "bg-red-500/15 text-red-400 border-red-500/25",
        status === "timeout" &&
          "bg-yellow-500/15 text-yellow-400 border-yellow-500/25",
        !status && "bg-zinc-700/40 text-zinc-500 border-zinc-700"
      )}
    >
      {status ?? "unknown"}
    </Badge>
  );
}

export function RunHistory({ jobId, onClose }: RunHistoryProps) {
  const trpc = useTRPC();

  const { data: runs, isLoading } = useQuery(
    trpc.cron.runs.queryOptions({ id: jobId, limit: 50 })
  );

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <h3 className="text-sm font-medium text-zinc-300">
          Run History
          {runs && (
            <span className="ml-2 text-xs text-zinc-500">
              ({runs.length} run{runs.length !== 1 ? "s" : ""})
            </span>
          )}
        </h3>
        <Button
          variant="ghost"
          size="icon-xs"
          className="text-zinc-500 hover:text-zinc-300"
          onClick={onClose}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Table */}
      <ScrollArea className="max-h-[400px]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-800 bg-zinc-900/50">
              <th className="px-4 py-2 text-left text-xs font-medium text-zinc-500">
                Timestamp
              </th>
              <th className="px-4 py-2 text-left text-xs font-medium text-zinc-500">
                Status
              </th>
              <th className="px-4 py-2 text-right text-xs font-medium text-zinc-500">
                Duration
              </th>
              <th className="px-4 py-2 text-left text-xs font-medium text-zinc-500">
                Error
              </th>
              <th className="px-4 py-2 text-left text-xs font-medium text-zinc-500">
                Session
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-zinc-500"
                >
                  Loading run history...
                </td>
              </tr>
            )}
            {!isLoading && (!runs || runs.length === 0) && (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-zinc-500"
                >
                  No runs recorded yet
                </td>
              </tr>
            )}
            {runs?.map((run, i) => (
              <tr
                key={`${run.ts}-${i}`}
                className="border-b border-zinc-800/50 hover:bg-zinc-800/30 transition-colors"
              >
                <td className="px-4 py-2 text-zinc-300 tabular-nums text-xs whitespace-nowrap">
                  {formatTimestamp(run.ts)}
                </td>
                <td className="px-4 py-2">
                  <StatusBadge status={run.status} />
                </td>
                <td className="px-4 py-2 text-right text-zinc-400 tabular-nums text-xs">
                  {formatDuration(run.durationMs)}
                </td>
                <td className="px-4 py-2 text-xs max-w-[200px]">
                  {run.error ? (
                    <span
                      className="text-red-400 truncate block"
                      title={run.error}
                    >
                      {run.error}
                    </span>
                  ) : (
                    <span className="text-zinc-600">\u2014</span>
                  )}
                </td>
                <td className="px-4 py-2 text-xs">
                  {run.sessionKey ? (
                    <Link
                      href={`/sessions/${encodeURIComponent(run.sessionKey)}`}
                      className="text-blue-400 hover:text-blue-300 hover:underline"
                    >
                      {run.sessionKey.length > 16
                        ? `${run.sessionKey.slice(0, 16)}...`
                        : run.sessionKey}
                    </Link>
                  ) : (
                    <span className="text-zinc-600">\u2014</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollArea>
    </div>
  );
}
