"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { cn } from "@/lib/utils";

interface CronNodeData {
  label: string;
  status?: "ok" | "error" | "timeout";
  agentId: string;
}

function CronNodeComponent({ data }: NodeProps & { data: CronNodeData }) {
  const { label, status } = data as CronNodeData;

  return (
    <div
      className={cn(
        "relative flex items-center gap-2 rounded-full border bg-zinc-900/60 px-3 py-1.5 shadow-md backdrop-blur-xl ring-1 ring-inset ring-white/10 transition-all hover:bg-zinc-800/80",
        status === "error"
          ? "border-red-500/50 bg-red-950/40 ring-red-500/20 shadow-[0_0_15px_rgba(239,68,68,0.25)]"
          : status === "timeout"
            ? "border-yellow-500/50 bg-yellow-950/40 ring-yellow-500/20 shadow-[0_0_15px_rgba(234,179,8,0.25)]"
            : "border-zinc-700/80 shadow-[0_0_15px_rgba(255,255,255,0.03)]"
      )}
      title={label}
    >
      <Handle type="target" position={Position.Top} className="!bg-zinc-600 !w-2 !h-2 opacity-0" />
      <span className="relative flex h-2 w-2 shrink-0">
        <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-75", status === "error" ? "bg-red-400" : status === "timeout" ? "bg-yellow-400" : "bg-emerald-400")} />
        <span className={cn("relative inline-flex h-2 w-2 rounded-full", status === "error" ? "bg-red-500" : status === "timeout" ? "bg-yellow-500" : "bg-emerald-500")} />
      </span>
      <span
        className={cn(
          "text-xs font-medium",
          status === "error" ? "text-red-400" : "text-zinc-300"
        )}
      >
        {label.length > 20 ? label.slice(0, 18) + "…" : label}
      </span>
    </div>
  );
}

export const CronNode = memo(CronNodeComponent);
