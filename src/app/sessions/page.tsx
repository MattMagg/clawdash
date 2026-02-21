"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { SessionList } from "@/components/sessions/session-list";
import { QueryError } from "@/components/ui/query-error";

export default function SessionsPage() {
  const trpc = useTRPC();

  const {
    data: sessionsData,
    isLoading: sessionsLoading,
    isError,
    error,
    refetch,
  } = useQuery(
    trpc.sessions.list.queryOptions({
      includeDerivedTitles: true,
      includeLastMessage: true,
    })
  );

  const { data: agentsData } = useQuery(trpc.agents.list.queryOptions());

  const sessions = (sessionsData as { sessions?: unknown[] })?.sessions ?? [];
  const agents = agentsData?.agents ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold text-zinc-50">Sessions</h1>
        <p className="text-sm text-zinc-500">
          All sessions across all agents
        </p>
      </div>
      {isError ? (
        <QueryError error={error} label="sessions" onRetry={() => refetch()} />
      ) : (
        <SessionList
          sessions={sessions as never[]}
          agents={agents}
          isLoading={sessionsLoading}
        />
      )}
    </div>
  );
}
