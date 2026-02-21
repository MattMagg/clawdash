"use client";

import { useState } from "react";
import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

function DiagRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 border-b border-zinc-800 last:border-b-0">
      <span className="text-xs font-medium text-zinc-500 shrink-0">
        {label}
      </span>
      <div className="text-xs text-zinc-200 text-right">{children}</div>
    </div>
  );
}

function ExpandableList({
  label,
  items,
}: {
  label: string;
  items: string[];
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="py-2 border-b border-zinc-800 last:border-b-0">
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs font-medium text-zinc-500">{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-200">{items.length}</span>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setExpanded(!expanded)}
            className="text-zinc-400 hover:text-zinc-200 text-[10px]"
          >
            {expanded ? "Collapse" : "Expand"}
          </Button>
        </div>
      </div>
      {expanded && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {items.map((item) => (
            <Badge
              key={item}
              variant="outline"
              className="border-zinc-700 text-zinc-400 text-[10px] font-mono"
            >
              {item}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

export function GatewayDiagnostics() {
  const trpc = useTRPC();
  const { data, isLoading, error } = useQuery(
    trpc.system.health.queryOptions()
  );

  if (isLoading) {
    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-6">
        <div className="h-64 animate-pulse rounded bg-zinc-800" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-900/50 bg-zinc-900 p-6">
        <p className="text-sm text-red-400">
          Failed to load diagnostics: {error.message}
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-6">
        <p className="text-sm text-zinc-500">No diagnostic data available</p>
      </div>
    );
  }

  const snapshot = data.snapshot as Record<string, unknown> | null | undefined;
  const server = data.server as
    | { version?: string; connId?: string; [key: string]: unknown }
    | null
    | undefined;

  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader className="pb-0">
        <CardTitle className="flex items-center gap-2 text-sm font-medium text-zinc-200">
          Gateway Connection
          <Badge
            className={cn(
              data.connected
                ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/25"
                : "bg-red-500/15 text-red-400 border-red-500/25"
            )}
          >
            {data.connected ? "Connected" : "Disconnected"}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col">
          {/* Server Info */}
          <DiagRow label="Server Version">
            {server?.version ?? "\u2014"}
          </DiagRow>

          <DiagRow label="Connection ID">
            <code className="font-mono text-[10px] text-zinc-400">
              {server?.connId ?? "\u2014"}
            </code>
          </DiagRow>

          {/* Uptime from snapshot */}
          <DiagRow label="Uptime">
            {(snapshot?.uptimeMs as number | undefined) != null
              ? formatUptime(snapshot!.uptimeMs as number)
              : "\u2014"}
          </DiagRow>

          {/* Auth mode from snapshot */}
          <DiagRow label="Auth Mode">
            {(snapshot?.authMode as string | undefined) ?? "\u2014"}
          </DiagRow>

          {/* Methods */}
          <ExpandableList label="Available Methods" items={data.methods} />

          {/* Events */}
          <ExpandableList label="Available Events" items={data.events} />
        </div>
      </CardContent>
    </Card>
  );
}
