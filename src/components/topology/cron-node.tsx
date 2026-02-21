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
        "rounded-full border bg-zinc-900 px-3 py-1.5 shadow-md",
        status === "error"
          ? "border-red-600 bg-red-950/30"
          : status === "timeout"
            ? "border-yellow-600"
            : "border-zinc-700"
      )}
      title={label}
    >
      <Handle type="target" position={Position.Top} className="!bg-zinc-600 !w-2 !h-2" />
      <span
        className={cn(
          "text-xs",
          status === "error" ? "text-red-400" : "text-zinc-400"
        )}
      >
        {label.length > 20 ? label.slice(0, 18) + "…" : label}
      </span>
    </div>
  );
}

export const CronNode = memo(CronNodeComponent);
