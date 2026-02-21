"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { SessionList } from "@/components/sessions/session-list";
import { QueryError } from "@/components/ui/query-error";
import { SkeletonLines } from "@/components/ui/skeleton-rows";
import { unwrapSessions } from "@/lib/gateway/unwrap";
import { NewSessionDialog } from "@/components/sessions/new-session-dialog";

function SessionsPageContent() {
  const searchParams = useSearchParams();
  const initialAgent = searchParams.get("agent") ?? undefined;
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

  const sessions = unwrapSessions(sessionsData);
  const agents = agentsData?.agents ?? [];

  return (
    <>
      {isError ? (
        <QueryError error={error} label="sessions" onRetry={() => refetch()} />
      ) : (
        <SessionList
          sessions={sessions as never[]}
          agents={agents}
          isLoading={sessionsLoading}
          initialAgentFilter={initialAgent}
        />
      )}
    </>
  );
}

export default function SessionsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-zinc-50">Sessions</h1>
          <p className="text-sm text-zinc-500">
            All sessions across all agents
          </p>
        </div>
        <NewSessionDialog />
      </div>
      <Suspense fallback={<SkeletonLines count={8} />}>
        <SessionsPageContent />
      </Suspense>
    </div>
  );
}
