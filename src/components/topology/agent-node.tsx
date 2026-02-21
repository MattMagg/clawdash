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
        "rounded-xl border-2 bg-zinc-900 px-4 py-3 shadow-lg transition-shadow hover:shadow-xl min-w-[120px]",
        isDefault ? "border-blue-600" : "border-zinc-700"
      )}
    >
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
