"use client";

import { cn } from "@/lib/utils";
import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";

type ConnectionStatus = "connected" | "reconnecting" | "offline";

const statusConfig: Record<
  ConnectionStatus,
  { color: string; pulse: boolean; label: string }
> = {
  connected: {
    color: "bg-emerald-500",
    pulse: false,
    label: "Connected",
  },
  reconnecting: {
    color: "bg-yellow-500",
    pulse: true,
    label: "Reconnecting",
  },
  offline: {
    color: "bg-red-500",
    pulse: false,
    label: "Offline",
  },
};

export function Topbar() {
  const trpc = useTRPC();
  const { data, error } = useQuery(trpc.system.health.queryOptions());

  let status: ConnectionStatus;
  if (error || data === undefined) {
    status = "offline";
  } else if (data.connected) {
    status = "connected";
  } else {
    status = "reconnecting";
  }

  const { color, pulse, label } = statusConfig[status];

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-800 bg-zinc-950 px-4">
      <span className="text-sm font-semibold tracking-tight text-zinc-50">
        Claw Dash
      </span>

      <div className="flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5">
          {pulse && (
            <span
              className={cn(
                "absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
                color
              )}
            />
          )}
          <span
            className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", color)}
          />
        </span>
        <span className="text-xs text-zinc-400">{label}</span>
      </div>
    </header>
  );
}
