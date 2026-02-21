"use client";

import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { EventCard } from "./event-card";
import type { FilterState } from "./filters";

interface EventFeedProps {
  filters: FilterState;
}

export function EventFeed({ filters }: EventFeedProps) {
  const trpc = useTRPC();

  const queryInput = {
    showAll: filters.showAll || undefined,
    agentId: filters.agentId || undefined,
    eventType: filters.eventType || undefined,
    severity: filters.severity || undefined,
    limit: 200,
  };

  const { data, isLoading } = useQuery({
    ...trpc.system.activity.queryOptions(queryInput),
    refetchInterval: 5000,
  });

  const events = data?.events ?? [];

  return (
    <div className="flex flex-col gap-2">
      {/* Count */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-zinc-500">
          {isLoading
            ? "Loading..."
            : `${events.length} event${events.length !== 1 ? "s" : ""}${
                data?.meta.totalBuffered
                  ? ` (${data.meta.totalBuffered} buffered)`
                  : ""
              }`}
        </span>
      </div>

      {/* Event list — already in reverse chronological order from collector */}
      {isLoading && (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-lg border border-zinc-800 bg-zinc-900"
            />
          ))}
        </div>
      )}

      {!isLoading && events.length === 0 && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-8 text-center text-sm text-zinc-500">
          No events captured yet. Events will appear as the gateway emits them.
        </div>
      )}

      {events.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </div>
  );
}
