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
        "group relative overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-900/80 px-4 py-3 shadow-lg ring-1 ring-inset ring-white/5 transition-all hover:bg-zinc-800/90 hover:ring-white/10 hover:shadow-[0_0_20px_rgba(255,255,255,0.05)] min-w-[120px] backdrop-blur-md",
        isDefault ? "border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.15)] ring-blue-500/20" : ""
      )}
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <Handle type="target" position={Position.Top} className="!bg-zinc-600" />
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
