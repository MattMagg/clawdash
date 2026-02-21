"use client";

import { cn } from "@/lib/utils";

export interface FilterState {
  showAll: boolean;
  agentId: string;
  eventType: string;
  severity: string;
}

interface FiltersProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  agentIds: string[];
  eventTypes: string[];
}

const selectClasses =
  "h-8 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 text-xs text-zinc-200 outline-none focus:ring-1 focus:ring-zinc-600";

export function Filters({
  filters,
  onChange,
  agentIds,
  eventTypes,
}: FiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Agent dropdown */}
      <select
        value={filters.agentId}
        onChange={(e) => onChange({ ...filters, agentId: e.target.value })}
        className={selectClasses}
      >
        <option value="">All Agents</option>
        {agentIds.map((id) => (
          <option key={id} value={id}>
            {id}
          </option>
        ))}
      </select>

      {/* Event type dropdown */}
      <select
        value={filters.eventType}
        onChange={(e) => onChange({ ...filters, eventType: e.target.value })}
        className={selectClasses}
      >
        <option value="">All Events</option>
        {eventTypes.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>

      {/* Severity dropdown */}
      <select
        value={filters.severity}
        onChange={(e) => onChange({ ...filters, severity: e.target.value })}
        className={selectClasses}
      >
        <option value="">All Severities</option>
        <option value="error">Error</option>
        <option value="warning">Warning</option>
        <option value="info">Info</option>
      </select>

      {/* Show all toggle */}
      <label className="flex items-center gap-1.5 text-xs text-zinc-400 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={filters.showAll}
          onChange={(e) => onChange({ ...filters, showAll: e.target.checked })}
          className={cn(
            "h-3.5 w-3.5 rounded border border-zinc-600 bg-zinc-900",
            "checked:bg-zinc-600 checked:border-zinc-500",
            "focus:ring-1 focus:ring-zinc-600 focus:ring-offset-0"
          )}
        />
        Show all
      </label>
    </div>
  );
}
