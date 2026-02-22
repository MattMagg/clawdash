"use client";

import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/ui/code-block";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface EventCardProps {
  event: {
    id: number;
    event: string;
    payload?: unknown;
    timestamp: number;
    severity: "info" | "warning" | "error";
    agentId?: string | undefined;
  };
}

const severityStyles: Record<string, string> = {
  error: "bg-red-500/15 text-red-400 border-red-500/25",
  warning: "bg-amber-500/15 text-amber-400 border-amber-500/25",
  info: "bg-zinc-700/40 text-zinc-400 border-zinc-600/25",
};

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 5_000) return "just now";
  if (diff < 60_000) return `${Math.floor(diff / 1_000)}s ago`;
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

function truncatePayload(payload: unknown, maxLen = 100): string {
  if (payload == null) return "";
  try {
    const str = JSON.stringify(payload);
    if (str.length <= maxLen) return str;
    return str.slice(0, maxLen) + "\u2026";
  } catch {
    return String(payload).slice(0, maxLen);
  }
}

export function EventCard({ event }: EventCardProps) {
  const payloadPreview = truncatePayload(event.payload);

  return (
    <div
      className={cn(
        "group/card flex flex-col gap-1.5 rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-5 py-4 shadow-md transition-all duration-300 hover:bg-zinc-800/90 hover:border-zinc-700 relative overflow-hidden backdrop-blur-xl",
        event.severity === "error" && "border-l-4 border-l-red-500/80 shadow-[inset_0_0_30px_rgba(220,38,38,0.03)]",
        event.severity === "warning" && "border-l-4 border-l-amber-500/80 shadow-[inset_0_0_30px_rgba(217,119,6,0.03)]",
        event.severity === "info" && "border-l-4 border-l-zinc-500/50"
      )}
    >
      <div className="flex items-center gap-3">
        {/* Event name */}
        <span className="font-mono text-sm font-semibold tracking-tight text-zinc-100">
          {event.event}
        </span>

        {/* Severity badge */}
        <Badge className={cn("text-[10px] uppercase font-bold tracking-wider", severityStyles[event.severity])}>
          {event.severity}
        </Badge>

        {/* Agent badge */}
        {event.agentId && (
          <Badge
            variant="outline"
            className="border-zinc-700/80 bg-zinc-800/50 text-zinc-300 text-[10px]"
          >
            {event.agentId}
          </Badge>
        )}

        {/* Timestamp */}
        <span className="ml-auto text-xs font-medium text-zinc-500 transition-colors group-hover/card:text-zinc-400">
          {formatRelativeTime(event.timestamp)}
        </span>
      </div>

      {/* Payload accordion */}
      {payloadPreview && (
        <details className="group/accordion mt-2">
          <summary className="flex cursor-pointer items-center gap-1.5 w-fit text-xs text-zinc-500 hover:text-zinc-300 font-medium transition-colors select-none outline-none focus-visible:ring-1 focus-visible:ring-zinc-600 rounded">
            <ChevronRight className="h-3.5 w-3.5 transition-transform duration-200 group-open/accordion:rotate-90" />
            View Payload
          </summary>
          <div className="mt-3 pl-2 border-l border-zinc-800/50 animate-in fade-in slide-in-from-top-2 duration-200 ease-out">
            <CodeBlock
              language="json"
              value={JSON.stringify(event.payload, null, 2)}
              className="bg-zinc-950/50 border-zinc-800/40"
            />
          </div>
        </details>
      )}
    </div>
  );
}
