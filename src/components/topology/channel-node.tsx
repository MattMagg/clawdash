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
    <div className="group relative overflow-hidden rounded-lg border border-zinc-800/80 bg-zinc-900/80 px-3 py-2 shadow-md ring-1 ring-inset ring-white/5 transition-all hover:bg-zinc-800/90 hover:ring-white/10 backdrop-blur-md">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <Handle type="target" position={Position.Top} className="!bg-zinc-600 !w-2 !h-2 opacity-0" />
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-500" : "bg-zinc-600"}`} />
        <span className="text-xs text-zinc-400">{label}</span>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-zinc-600 !w-2 !h-2" />
    </div>
  );
}

export const ChannelNode = memo(ChannelNodeComponent);
