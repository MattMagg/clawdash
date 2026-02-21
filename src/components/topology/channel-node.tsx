"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

interface ChannelNodeData {
  label: string;
  connected?: boolean;
}

function ChannelNodeComponent({ data }: NodeProps & { data: ChannelNodeData }) {
  const { label, connected } = data as ChannelNodeData;

  return (
    <div className="rounded-lg border border-zinc-700 bg-zinc-900/80 px-3 py-2 shadow-md">
      <Handle type="target" position={Position.Top} className="!bg-zinc-600 !w-2 !h-2" />
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-500" : "bg-zinc-600"}`} />
        <span className="text-xs text-zinc-400">{label}</span>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-zinc-600 !w-2 !h-2" />
    </div>
  );
}

export const ChannelNode = memo(ChannelNodeComponent);
