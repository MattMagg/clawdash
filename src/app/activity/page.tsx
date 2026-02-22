"use client";

import { Suspense, useCallback } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { Filters, type FilterState } from "@/components/activity/filters";
import { EventFeed } from "@/components/activity/event-feed";
import { QueryError } from "@/components/ui/query-error";
import { SkeletonLines } from "@/components/ui/skeleton-rows";

function filtersFromParams(params: URLSearchParams): FilterState {
  return {
    showAll: params.get("showAll") === "true",
    agentId: params.get("agentId") ?? "",
    eventType: params.get("eventType") ?? "",
    severity: params.get("severity") ?? "",
  };
}

function ActivityPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = filtersFromParams(searchParams);

  const setFilters = useCallback(
    (next: FilterState) => {
      const params = new URLSearchParams();
      if (next.showAll) params.set("showAll", "true");
      if (next.agentId) params.set("agentId", next.agentId);
      if (next.eventType) params.set("eventType", next.eventType);
      if (next.severity) params.set("severity", next.severity);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    },
    [router, pathname]
  );

  const trpc = useTRPC();
  const { data: agentsData } = useQuery(trpc.agents.list.queryOptions());
  const agentIds = (agentsData?.agents ?? []).map((a: { id: string }) => a.id);

  const {
    data: activityData,
    isError,
    error,
    refetch,
  } = useQuery(
    trpc.system.activity.queryOptions({ showAll: true, limit: 1 })
  );
  const eventTypes = activityData?.meta.eventTypes ?? [];

  return (
    <>
      {isError ? (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
          <QueryError
            error={error}
            label="activity stream"
            onRetry={() => refetch()}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
            <Filters
              filters={filters}
              onChange={setFilters}
              agentIds={agentIds}
              eventTypes={eventTypes}
            />
          </div>
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-150 fill-mode-both">
            <EventFeed filters={filters} />
          </div>
        </div>
      )}
    </>
  );
}

export default function ActivityPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold text-zinc-50">Activity Stream</h1>
        <p className="text-sm text-zinc-500">
          Real-time gateway events across all agents
        </p>
      </div>
      <Suspense fallback={<SkeletonLines count={6} />}>
        <ActivityPageContent />
      </Suspense>
    </div>
  );
}
