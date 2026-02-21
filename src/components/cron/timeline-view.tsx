"use client";

import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";

interface TimelineJob {
  id: string;
  name: string;
  agentId: string;
  enabled: boolean;
  schedule: { kind: string; expr?: string };
}

interface TimelineViewProps {
  jobs: TimelineJob[];
}

// Agent-to-color mapping for visual distinction
const AGENT_COLORS: Record<string, string> = {
  main: "bg-blue-500",
  matt: "bg-violet-500",
  "hidden-industries": "bg-amber-500",
  "openclaw-ops": "bg-emerald-500",
};

function getAgentColor(agentId: string): string {
  return AGENT_COLORS[agentId] ?? "bg-zinc-400";
}

/**
 * Parse a basic cron expression and return the hours at which it fires.
 * Handles:
 *   - Specific hour: "0 8 * * *" -> [8]
 *   - Comma-separated: "0 8,12,18 * * *" -> [8,12,18]
 *   - Range: "0 8-10 * * *" -> [8,9,10]
 *   - Step: "0 *\/2 * * *" -> [0,2,4,6,8,10,12,14,16,18,20,22]
 *   - Wildcard: "30 * * * *" -> [0..23]
 */
function parseCronHours(expr: string): number[] {
  const parts = expr.trim().split(/\s+/);
  if (parts.length < 5) return [];

  const hourField = parts[1];
  if (!hourField) return [];

  const hours: Set<number> = new Set();

  // Split by comma first (e.g., "8,12,18")
  const segments = hourField.split(",");
  for (const segment of segments) {
    // Step pattern: */N or N-M/S
    if (segment.includes("/")) {
      const [range, stepStr] = segment.split("/");
      const step = parseInt(stepStr ?? "1", 10);
      if (isNaN(step) || step < 1) continue;

      let start = 0;
      let end = 23;
      if (range && range !== "*") {
        if (range.includes("-")) {
          const [lo, hi] = range.split("-");
          start = parseInt(lo ?? "0", 10);
          end = parseInt(hi ?? "23", 10);
        } else {
          start = parseInt(range, 10);
        }
      }
      for (let h = start; h <= end; h += step) {
        if (h >= 0 && h <= 23) hours.add(h);
      }
    }
    // Range pattern: N-M
    else if (segment.includes("-")) {
      const [lo, hi] = segment.split("-");
      const start = parseInt(lo ?? "0", 10);
      const end = parseInt(hi ?? "23", 10);
      for (let h = start; h <= end; h++) {
        if (h >= 0 && h <= 23) hours.add(h);
      }
    }
    // Wildcard
    else if (segment === "*") {
      for (let h = 0; h <= 23; h++) hours.add(h);
    }
    // Specific number
    else {
      const h = parseInt(segment, 10);
      if (!isNaN(h) && h >= 0 && h <= 23) hours.add(h);
    }
  }

  return Array.from(hours).sort((a, b) => a - b);
}

function HourLabel({ hour }: { hour: number }) {
  const display =
    hour === 0
      ? "12a"
      : hour < 12
        ? `${hour}a`
        : hour === 12
          ? "12p"
          : `${hour - 12}p`;
  return (
    <span className="text-[10px] text-zinc-600 tabular-nums">{display}</span>
  );
}

export function TimelineView({ jobs }: TimelineViewProps) {
  const cronJobs = jobs.filter(
    (j) => j.schedule.kind === "cron" && j.schedule.expr
  );

  if (cronJobs.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-center text-sm text-zinc-500">
        No cron-scheduled jobs to display
      </div>
    );
  }

  const hours = Array.from({ length: 24 }, (_, i) => i);

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      {/* Hour labels */}
      <div className="mb-1 flex">
        <div className="w-36 shrink-0" />
        <div className="flex flex-1">
          {hours.map((h) => (
            <div
              key={h}
              className="flex-1 text-center"
              style={{ minWidth: 0 }}
            >
              {h % 3 === 0 && <HourLabel hour={h} />}
            </div>
          ))}
        </div>
      </div>

      {/* Job rows */}
      <div className="flex flex-col gap-1.5">
        {cronJobs.map((job) => {
          const fireHours = parseCronHours(job.schedule.expr!);
          return (
            <div key={job.id} className="flex items-center">
              {/* Job label */}
              <div className="w-36 shrink-0 pr-3">
                <span
                  className={cn(
                    "truncate block text-xs",
                    job.enabled ? "text-zinc-300" : "text-zinc-600"
                  )}
                  title={job.name}
                >
                  {job.name}
                </span>
              </div>

              {/* Timeline bar */}
              <div className="relative flex flex-1 h-6 rounded bg-zinc-800/50">
                {hours.map((h) => {
                  const fires = fireHours.includes(h);
                  return (
                    <div
                      key={h}
                      className={cn(
                        "flex-1 flex items-center justify-center border-r border-zinc-800/30 last:border-r-0",
                        h % 3 === 0 && "border-r-zinc-700/40"
                      )}
                      style={{ minWidth: 0 }}
                    >
                      {fires && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              className={cn(
                                "h-3.5 w-3.5 rounded-full shrink-0 transition-opacity",
                                getAgentColor(job.agentId),
                                !job.enabled && "opacity-30"
                              )}
                            />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="text-xs">
                              {job.name} - {h.toString().padStart(2, "0")}:00
                            </p>
                            <p className="text-[10px] text-zinc-400">
                              {job.agentId} / {job.schedule.expr}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap gap-3 border-t border-zinc-800 pt-3">
        {Array.from(new Set(cronJobs.map((j) => j.agentId))).map((agentId) => (
          <div key={agentId} className="flex items-center gap-1.5">
            <span
              className={cn("h-2.5 w-2.5 rounded-full", getAgentColor(agentId))}
            />
            <span className="text-[10px] text-zinc-500">{agentId}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
