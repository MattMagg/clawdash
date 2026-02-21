"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { HealthCards } from "@/components/home/health-cards";
import { RecentAlerts } from "@/components/home/recent-alerts";
import { ActiveSessions } from "@/components/home/active-sessions";
import { SystemGraph } from "@/components/topology/system-graph";
import { QueryError } from "@/components/ui/query-error";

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
  // Gateway returns { jobs: [...] } from cron.list — unwrap
  const cronJobs = (
    (cronData as { jobs?: unknown[] })?.jobs ??
    (Array.isArray(cronData) ? cronData : [])
  ) as Array<{
    id: string;
    name: string;
    agentId: string;
    enabled: boolean;
    state: { lastStatus?: "ok" | "error" | "timeout" };
  }>;

  // Build session counts per agent
  const sessionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    const sessions = (sessionsData as { sessions?: Array<{ origin?: { from?: string } }> })?.sessions ?? [];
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
    const raw = channelsData as unknown as Record<string, unknown>;
    // channels.status returns { channels: { slack: {...}, ... }, channelOrder: [...] }
    const channelMap =
      (raw.channels as Record<string, unknown> | undefined) ?? raw;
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
      <section>
        <h2 className="mb-3 text-sm font-medium text-zinc-400">
          System Health
        </h2>
        <HealthCards />
      </section>

      {/* Topology Graph */}
      {agentsError && (
        <section>
          <QueryError
            error={agentsErr}
            label="agents"
            onRetry={() => refetchAgents()}
          />
        </section>
      )}
      {agents.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-medium text-zinc-400">Topology</h2>
          <SystemGraph
            agents={agents}
            cronJobs={cronJobs}
            channels={channels}
            sessionCounts={sessionCounts}
          />
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Sessions */}
        <section>
          <ActiveSessions />
        </section>

        {/* Recent Alerts */}
        <section>
          <RecentAlerts />
        </section>
      </div>
    </div>
  );
}
