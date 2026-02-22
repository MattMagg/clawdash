"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface AgentNodeData {
  label: string;
  emoji?: string;
  sessionCount: number;
  isDefault?: boolean;
  agentId: string;
}

function AgentNodeComponent({ data }: NodeProps & { data: AgentNodeData }) {
  const { label, emoji, sessionCount, isDefault } = data as AgentNodeData;

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/60 px-5 py-4 shadow-lg ring-1 ring-inset ring-white/5 transition-all duration-300 hover:bg-zinc-800/90 hover:ring-white/20 hover:shadow-[0_0_30px_rgba(255,255,255,0.08)] min-w-[140px] backdrop-blur-xl",
        isDefault ? "border-blue-500/50 shadow-[0_0_20px_rgba(59,130,246,0.2)] ring-blue-500/20" : "",
        sessionCount > 0 ? "shadow-[0_0_15px_rgba(16,185,129,0.15)] ring-emerald-500/20 border-emerald-900/50" : ""
      )}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-zinc-800/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <Handle type="target" position={Position.Top} className="!bg-zinc-500 !w-2 !h-2 !border-none" />
      <div className="flex flex-col items-center gap-1.5">
        {emoji && <span className="text-2xl">{emoji}</span>}
        <span className="text-sm font-medium text-zinc-200">{label}</span>
        {sessionCount > 0 && (
          <Badge
            variant="outline"
            className="border-emerald-700 text-emerald-400 text-xs"
          >
            {sessionCount} session{sessionCount !== 1 ? "s" : ""}
          </Badge>
        )}
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-zinc-600"
      />
    </div>
  );
}

export const AgentNode = memo(AgentNodeComponent);
