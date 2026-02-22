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
        "flex flex-col gap-1.5 rounded-lg border border-zinc-800/80 bg-zinc-900/80 px-4 py-3 shadow-sm transition-all hover:bg-zinc-800/90 hover:border-zinc-700 relative overflow-hidden ring-1 ring-inset ring-white/5 backdrop-blur-sm",
        event.severity === "error" && "border-red-900/50 shadow-[inset_0_0_20px_rgba(220,38,38,0.05)] ring-red-500/10",
        event.severity === "warning" && "border-amber-900/30 shadow-[inset_0_0_20px_rgba(217,119,6,0.05)] ring-amber-500/10"
      )}
    >
      <div className="flex items-center gap-2">
        {/* Event name */}
        <span className="font-mono text-sm font-medium text-zinc-200">
          {event.event}
        </span>

        {/* Severity badge */}
        <Badge className={cn("text-[10px]", severityStyles[event.severity])}>
          {event.severity}
        </Badge>

        {/* Agent badge */}
        {event.agentId && (
          <Badge
            variant="outline"
            className="border-zinc-700 text-zinc-400 text-[10px]"
          >
            {event.agentId}
          </Badge>
        )}

        {/* Timestamp */}
        <span className="ml-auto text-xs text-zinc-500">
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
