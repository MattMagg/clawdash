"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useTRPC } from "@/lib/trpc/react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface SessionRow {
  key: string;
  label?: string;
  derivedTitle?: string;
  displayName?: string;
  model?: string;
  updatedAt: number | null;
  origin?: { surface?: string };
}

function formatDuration(ms: number | null): string {
  if (!ms) return "—";
  const diff = Date.now() - ms;
  if (diff < 0) return "just started";
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

export function ActiveSessions() {
  const trpc = useTRPC();
  const { data, isLoading } = useQuery(
    trpc.sessions.list.queryOptions({ activeMinutes: 30 })
  );

  const sessions = ((data as { sessions?: SessionRow[] })?.sessions ?? []) as SessionRow[];

  return (
    <Card className="bg-zinc-900 border-zinc-800">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-zinc-300">
          Active Sessions
          {sessions.length > 0 && (
            <Badge variant="outline" className="ml-2 border-emerald-700 text-emerald-400 text-xs">
              {sessions.length}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <p className="text-sm text-zinc-500">Loading...</p>
        )}
        {!isLoading && sessions.length === 0 && (
          <p className="text-sm text-zinc-500">No active sessions</p>
        )}
        {sessions.length > 0 && (
          <div className="flex flex-col gap-2">
            {sessions.slice(0, 10).map((s) => (
              <Link
                key={s.key}
                href={`/sessions/${encodeURIComponent(s.key)}`}
                className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-zinc-800/50 transition-colors"
              >
                <span className="truncate text-zinc-200">
                  {s.label ?? s.derivedTitle ?? s.displayName ?? s.key}
                </span>
                <span className="ml-2 shrink-0 text-xs text-zinc-500">
                  {formatDuration(s.updatedAt)}
                </span>
              </Link>
            ))}
            {sessions.length > 10 && (
              <Link
                href="/sessions"
                className="text-xs text-zinc-500 hover:text-zinc-400 text-center"
              >
                +{sessions.length - 10} more
              </Link>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
