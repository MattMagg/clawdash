"use client";

import { useState } from "react";
import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { Filters, type FilterState } from "@/components/activity/filters";
import { EventFeed } from "@/components/activity/event-feed";
import { QueryError } from "@/components/ui/query-error";

const defaultFilters: FilterState = {
  showAll: false,
  agentId: "",
  eventType: "",
  severity: "",
};

export default function ActivityPage() {
  const [filters, setFilters] = useState<FilterState>(defaultFilters);

  const trpc = useTRPC();

  // Fetch agents for the agent filter dropdown
  const { data: agentsData } = useQuery(trpc.agents.list.queryOptions());
  const agentIds = (agentsData?.agents ?? []).map((a) => a.id);

  // Fetch activity meta to populate event type dropdown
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
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold text-zinc-50">Activity Stream</h1>
        <p className="text-sm text-zinc-500">
          Real-time gateway events across all agents
        </p>
      </div>

      {isError ? (
        <QueryError
          error={error}
          label="activity stream"
          onRetry={() => refetch()}
        />
      ) : (
        <>
          <Filters
            filters={filters}
            onChange={setFilters}
            agentIds={agentIds}
            eventTypes={eventTypes}
          />
          <EventFeed filters={filters} />
        </>
      )}
    </div>
  );
}
