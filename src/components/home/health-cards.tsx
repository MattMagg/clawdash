"use client";

import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m`;
  return `${seconds}s`;
}

function SkeletonValue() {
  return (
    <div className="h-7 w-16 animate-pulse rounded bg-zinc-800" />
  );
}

export function HealthCards() {
  const trpc = useTRPC();
  const { data } = useQuery(trpc.system.health.queryOptions());
  const { data: agentsData } = useQuery(trpc.agents.list.queryOptions());

  const loading = data === undefined;
  const agentCount = agentsData?.agents?.length;

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
      {/* Gateway Status */}
      <Card className="group relative overflow-hidden bg-zinc-900/80 border-zinc-800 ring-1 ring-inset ring-white/5 transition-all duration-300 hover:bg-zinc-800/80 hover:ring-white/10 hover:shadow-[0_0_15px_rgba(255,255,255,0.03)]">
        <CardHeader className="pb-0">
          <CardTitle className="text-xs font-medium text-zinc-400">
            Gateway
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <SkeletonValue />
          ) : data.connected ? (
            <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/25">
              Connected
            </Badge>
          ) : (
            <Badge className="bg-red-500/15 text-red-400 border-red-500/25">
              Offline
            </Badge>
          )}
        </CardContent>
      </Card>

      {/* Server Version */}
      <Card className="group relative overflow-hidden bg-zinc-900/80 border-zinc-800 ring-1 ring-inset ring-white/5 transition-all duration-300 hover:bg-zinc-800/80 hover:ring-white/10 hover:shadow-[0_0_15px_rgba(255,255,255,0.03)]">
        <CardHeader className="pb-0">
          <CardTitle className="text-xs font-medium text-zinc-400">
            Version
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <SkeletonValue />
          ) : (
            <p className="text-lg font-semibold text-zinc-50">
              {data.server?.version ?? "\u2014"}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Uptime */}
      <Card className="group relative overflow-hidden bg-zinc-900/80 border-zinc-800 ring-1 ring-inset ring-white/5 transition-all duration-300 hover:bg-zinc-800/80 hover:ring-white/10 hover:shadow-[0_0_15px_rgba(255,255,255,0.03)]">
        <CardHeader className="pb-0">
          <CardTitle className="text-xs font-medium text-zinc-400">
            Uptime
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <SkeletonValue />
          ) : (
            <p className="text-lg font-semibold text-zinc-50">
              {data.snapshot?.uptimeMs != null
                ? formatUptime(data.snapshot.uptimeMs)
                : "\u2014"}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Agents */}
      <Card className="group relative overflow-hidden bg-zinc-900/80 border-zinc-800 ring-1 ring-inset ring-white/5 transition-all duration-300 hover:bg-zinc-800/80 hover:ring-white/10 hover:shadow-[0_0_15px_rgba(255,255,255,0.03)]">
        <CardHeader className="pb-0">
          <CardTitle className="text-xs font-medium text-zinc-400">
            Agents
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <SkeletonValue />
          ) : (
            <p className="text-lg font-semibold text-zinc-50">
              {agentCount !== undefined ? agentCount : "\u2014"}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Methods */}
      <Card className="group relative overflow-hidden bg-zinc-900/80 border-zinc-800 ring-1 ring-inset ring-white/5 transition-all duration-300 hover:bg-zinc-800/80 hover:ring-white/10 hover:shadow-[0_0_15px_rgba(255,255,255,0.03)]">
        <CardHeader className="pb-0">
          <CardTitle className="text-xs font-medium text-zinc-400">
            Methods
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <SkeletonValue />
          ) : (
            <p className="text-lg font-semibold text-zinc-50">
              {data.methods.length}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Events */}
      <Card className="group relative overflow-hidden bg-zinc-900/80 border-zinc-800 ring-1 ring-inset ring-white/5 transition-all duration-300 hover:bg-zinc-800/80 hover:ring-white/10 hover:shadow-[0_0_15px_rgba(255,255,255,0.03)]">
        <CardHeader className="pb-0">
          <CardTitle className="text-xs font-medium text-zinc-400">
            Events
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <SkeletonValue />
          ) : (
            <p className="text-lg font-semibold text-zinc-50">
              {data.events.length}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
