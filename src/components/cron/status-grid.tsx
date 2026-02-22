"use client";

import { useTRPC } from "@/lib/trpc/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useGatewayHealth } from "@/hooks/use-gateway-health";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Play, Loader2 } from "lucide-react";
import { unwrapCronJobs } from "@/lib/gateway/unwrap";
import type { CronJob } from "@/types/gateway";

interface StatusGridProps {
  onSelectJob: (jobId: string) => void;
}

function formatRelativeTime(ms: number | undefined | null): string {
  if (!ms) return "\u2014";
  const diff = Date.now() - ms;
  if (diff < 0) return "just now";
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

function formatFutureTime(ms: number | undefined | null): string {
  if (!ms) return "\u2014";
  const diff = ms - Date.now();
  if (diff < 0) return "overdue";
  if (diff < 60_000) return "< 1m";
  if (diff < 3_600_000) return `in ${Math.floor(diff / 60_000)}m`;
  if (diff < 86_400_000) return `in ${Math.floor(diff / 3_600_000)}h`;
  return `in ${Math.floor(diff / 86_400_000)}d`;
}

function formatDuration(ms: number | undefined | null): string {
  if (!ms) return "\u2014";
  if (ms < 1_000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1_000).toFixed(1)}s`;
  return `${(ms / 60_000).toFixed(1)}m`;
}

function StatusDot({ status }: { status?: string | null }) {
  return (
    <span
      className={cn(
        "inline-block h-2.5 w-2.5 rounded-full shrink-0",
        status === "ok" && "bg-emerald-500",
        status === "error" && "bg-red-500",
        status === "timeout" && "bg-yellow-500",
        !status && "bg-zinc-600"
      )}
    />
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="h-44 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900"
        />
      ))}
    </div>
  );
}

export function StatusGrid({ onSelectJob }: StatusGridProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const { data: cronData, isLoading, isError, error, refetch } = useQuery(
    trpc.cron.list.queryOptions({ includeDisabled: true })
  );

  const jobs: CronJob[] | undefined = cronData ? unwrapCronJobs(cronData) : undefined;

  const { isOffline, hasMethod } = useGatewayHealth();
  const canToggle = !isOffline && hasMethod("cron.update");
  const canRun = !isOffline && hasMethod("cron.run");

  const toggleMutation = useMutation(
    trpc.cron.toggle.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.cron.list.queryKey() });
      },
      onError: (err) => {
        console.error("[claw-dash] Toggle failed:", err.message);
      },
    })
  );

  const runMutation = useMutation(
    trpc.cron.run.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.cron.list.queryKey() });
      },
      onError: (err) => {
        console.error("[claw-dash] Run failed:", err.message);
      },
    })
  );

  if (isLoading) {
    return <SkeletonGrid />;
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6 text-center">
        <p className="text-sm text-red-400">
          {error?.message?.toLowerCase().includes("auth")
            ? "Authentication failed — check your gateway token"
            : "Failed to load cron jobs"}
        </p>
        <button
          onClick={() => refetch()}
          className="mt-2 rounded bg-zinc-800 px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-700"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!jobs || jobs.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center text-sm text-zinc-500">
        No cron jobs found
      </div>
    );
  }

  // Sort: errors first, then enabled before disabled, then by name
  const sorted = [...jobs].sort((a, b) => {
    const aErrors = a.state.consecutiveErrors ?? 0;
    const bErrors = b.state.consecutiveErrors ?? 0;
    if (aErrors > 0 && bErrors === 0) return -1;
    if (bErrors > 0 && aErrors === 0) return 1;
    if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return (
    <TooltipProvider>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {sorted.map((job) => {
          const hasErrors = (job.state.consecutiveErrors ?? 0) > 0;
          const scheduleExpr =
            job.schedule.kind === "cron"
              ? job.schedule.expr
              : job.schedule.kind === "every"
                ? `every ${((job.schedule.everyMs ?? 0) / 60_000).toFixed(0)}m`
                : job.schedule.at ?? "\u2014";
          const tz =
            job.schedule.kind === "cron"
              ? (job.schedule.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone)
              : null;

          return (
            <Card
              key={job.id}
              className={cn(
                "border-zinc-800 bg-zinc-900 cursor-pointer transition-colors hover:bg-zinc-800/70",
                hasErrors && "border-l-4 border-l-red-500"
              )}
              onClick={() => onSelectJob(job.id)}
            >
              <CardContent className="flex flex-col gap-3 pt-5">
                {/* Header row: name + status dot + enabled badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <StatusDot status={job.state.lastStatus} />
                    <span className="truncate text-sm font-bold text-zinc-100">
                      {job.name}
                    </span>
                  </div>
                  <Badge
                    className={cn(
                      "text-[10px] shrink-0",
                      job.enabled
                        ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/25"
                        : "bg-zinc-700/40 text-zinc-500 border-zinc-700"
                    )}
                  >
                    {job.enabled ? "Enabled" : "Disabled"}
                  </Badge>
                </div>

                {/* Agent + schedule */}
                <div className="flex items-center gap-3 text-xs text-zinc-500">
                  <span>{job.agentId}</span>
                  <span className="text-zinc-700">/</span>
                  <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-400">
                    {scheduleExpr}
                  </code>
                  {tz && (
                    <span className="text-[10px] text-zinc-600">{tz}</span>
                  )}
                </div>

                {/* Stats row */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-zinc-500">Last run</span>
                    <p className="text-zinc-300">
                      {formatRelativeTime(job.state.lastRunAtMs)}
                    </p>
                  </div>
                  <div>
                    <span className="text-zinc-500">Duration</span>
                    <p className="text-zinc-300">
                      {formatDuration(job.state.lastDurationMs)}
                    </p>
                  </div>
                  <div>
                    <span className="text-zinc-500">Next run</span>
                    <p className="text-zinc-300">
                      {formatFutureTime(job.state.nextRunAtMs)}
                    </p>
                  </div>
                </div>

                {/* Error count badge */}
                {hasErrors && (
                  <Badge className="w-fit bg-red-500/15 text-red-400 border-red-500/25 text-[10px]">
                    {job.state.consecutiveErrors} consecutive error
                    {(job.state.consecutiveErrors ?? 0) > 1 ? "s" : ""}
                  </Badge>
                )}

                {/* Controls */}
                <div className="flex items-center gap-2 pt-1 border-t border-zinc-800">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={job.enabled}
                    aria-label={job.enabled ? `Disable ${job.name}` : `Enable ${job.name}`}
                    disabled={!canToggle}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!canToggle) return;
                      toggleMutation.mutate({
                        id: job.id,
                        enabled: !job.enabled,
                      });
                    }}
                    className={cn(
                      "relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors",
                      !canToggle ? "cursor-not-allowed opacity-50" : "cursor-pointer",
                      job.enabled ? "bg-emerald-600" : "bg-zinc-700"
                    )}
                  >
                    <span
                      className={cn(
                        "pointer-events-none inline-block h-4 w-4 translate-y-0.5 rounded-full bg-white shadow transition-transform",
                        job.enabled ? "translate-x-4.5" : "translate-x-0.5"
                      )}
                    />
                  </button>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Run ${job.name} now`}
                        className="ml-auto bg-zinc-900/50 hover:bg-zinc-800 border-zinc-700/50 text-zinc-300 hover:text-zinc-100 transition-all hover:scale-105 active:scale-95 shadow-sm hover:shadow-[0_0_15px_rgba(255,255,255,0.05)] h-7 px-3 text-xs"
                        disabled={runMutation.isPending || !canRun}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!canRun) return;
                          runMutation.mutate({ id: job.id, mode: "force" });
                        }}
                      >
                        {runMutation.isSuccess &&
                          runMutation.variables?.id === job.id ? (
                          <span className="text-emerald-400 text-xs">Triggered</span>
                        ) : runMutation.isPending &&
                          runMutation.variables?.id === job.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        {!(runMutation.isSuccess && runMutation.variables?.id === job.id) && "Run Now"}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      Force-run this job immediately
                    </TooltipContent>
                  </Tooltip>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </TooltipProvider>
  );
}
