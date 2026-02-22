"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { HealthCards } from "@/components/home/health-cards";
import { RecentAlerts } from "@/components/home/recent-alerts";
import { ActiveSessions } from "@/components/home/active-sessions";
import { SystemGraph } from "@/components/topology/system-graph";
import { QueryError } from "@/components/ui/query-error";
import { unwrapCronJobs, unwrapChannels, unwrapSessions } from "@/lib/gateway/unwrap";

export default function Home() {
  const trpc = useTRPC();

  const {
    data: agentsData,
    isError: agentsError,
    error: agentsErr,
    refetch: refetchAgents,
  } = useQuery(trpc.agents.list.queryOptions());
  const { data: cronData } = useQuery(
    trpc.cron.list.queryOptions({ includeDisabled: true })
  );
  const { data: channelsData } = useQuery(trpc.system.channels.queryOptions());
  const { data: sessionsData } = useQuery(
    trpc.sessions.list.queryOptions({ activeMinutes: 60 })
  );

  const agents = agentsData?.agents ?? [];
  const cronJobs = unwrapCronJobs(cronData);

  // Build session counts per agent
  const sessionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    const sessions = unwrapSessions(sessionsData);
    for (const s of sessions) {
      const from = s.origin?.from;
      if (from) {
        counts[from] = (counts[from] ?? 0) + 1;
      }
    }
    return counts;
  }, [sessionsData]);

  // Extract channels from gateway data
  const channels = useMemo(() => {
    if (!channelsData) return [];
    const channelMap = unwrapChannels(channelsData);
    return Object.entries(channelMap).map(([name, val]) => ({
      name,
      connected:
        (val as { running?: boolean })?.running ??
        (val as { configured?: boolean })?.configured ??
        false,
      agentId: (val as { agentId?: string })?.agentId,
    }));
  }, [channelsData]);

  return (
    <div className="flex flex-col gap-6">
      {/* System Health */}
      <section className="animate-in fade-in slide-in-from-bottom-4 duration-700">
        <h2 className="mb-3 text-sm font-medium text-zinc-400">
          System Health
        </h2>
        <HealthCards />
      </section>

      {/* Topology Graph */}
      {agentsError && (
        <section className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-100 fill-mode-both">
          <QueryError
            error={agentsErr}
            label="agents"
            onRetry={() => refetchAgents()}
          />
        </section>
      )}
      <section className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-100 fill-mode-both">
        <h2 className="mb-3 text-sm font-medium text-zinc-400">Topology</h2>
        {agents.length > 0 ? (
          <SystemGraph
            agents={agents}
            cronJobs={cronJobs}
            channels={channels}
            sessionCounts={sessionCounts}
          />
        ) : (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center text-sm text-zinc-500">
            No agents configured
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Sessions */}
        <section className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-200 fill-mode-both">
          <ActiveSessions />
        </section>

        {/* Recent Alerts */}
        <section className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-300 fill-mode-both">
          <RecentAlerts />
        </section>
      </div>
    </div>
  );
}
