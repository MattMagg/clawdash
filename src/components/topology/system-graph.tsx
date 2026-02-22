"use client";

import { useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  ReactFlow,
  Background,
  type Node,
  type Edge,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { AgentNode } from "./agent-node";
import { CronNode } from "./cron-node";
import { ChannelNode } from "./channel-node";

interface Agent {
  id: string;
  name?: string;
  emoji?: string;
  default?: boolean;
}

interface CronJob {
  id: string;
  name: string;
  agentId: string;
  enabled: boolean;
  state: {
    lastStatus?: string | null;
  };
}

interface Channel {
  name: string;
  connected?: boolean;
  agentId?: string;
}

interface SystemGraphProps {
  agents: Agent[];
  cronJobs: CronJob[];
  channels: Channel[];
  sessionCounts: Record<string, number>;
}

const nodeTypes: NodeTypes = {
  agent: AgentNode as unknown as NodeTypes["agent"],
  cron: CronNode as unknown as NodeTypes["cron"],
  channel: ChannelNode as unknown as NodeTypes["channel"],
};

export function SystemGraph({
  agents,
  cronJobs,
  channels,
  sessionCounts,
}: SystemGraphProps) {
  const router = useRouter();

  const { nodes, edges } = useMemo(() => {
    const n: Node[] = [];
    const e: Edge[] = [];

    // Place agents in a horizontal row at center
    const agentY = 200;
    const agentSpacing = 220;
    const agentStartX = -(agents.length - 1) * (agentSpacing / 2);

    agents.forEach((agent, i) => {
      n.push({
        id: `agent-${agent.id}`,
        type: "agent",
        position: { x: agentStartX + i * agentSpacing, y: agentY },
        data: {
          label: agent.name ?? agent.id,
          emoji: agent.emoji,
          sessionCount: sessionCounts[agent.id] ?? 0,
          isDefault: agent.default,
          agentId: agent.id,
        },
      });
    });

    // Place cron jobs below their parent agents
    const cronByAgent = new Map<string, CronJob[]>();
    cronJobs.forEach((job) => {
      const list = cronByAgent.get(job.agentId) ?? [];
      list.push(job);
      cronByAgent.set(job.agentId, list);
    });

    cronByAgent.forEach((jobs, agentId) => {
      const agentNode = n.find((nd) => nd.id === `agent-${agentId}`);
      if (!agentNode) return;

      const cronSpacing = 140;
      const startX =
        agentNode.position.x - ((jobs.length - 1) * cronSpacing) / 2;

      jobs.forEach((job, j) => {
        const nodeId = `cron-${job.id}`;
        n.push({
          id: nodeId,
          type: "cron",
          position: { x: startX + j * cronSpacing, y: agentNode.position.y + 120 },
          data: {
            label: job.name,
            status: job.state.lastStatus,
            agentId: job.agentId,
          },
        });
        e.push({
          id: `edge-${agentId}-${job.id}`,
          source: `agent-${agentId}`,
          target: nodeId,
          style: {
            stroke:
              job.state.lastStatus === "error" ? "#ef4444" : "#52525b",
            strokeWidth: 1.5,
          },
          animated: job.enabled,
        });
      });
    });

    // Place channels above agents
    channels.forEach((ch, i) => {
      const channelSpacing = 180;
      const startX = -(channels.length - 1) * (channelSpacing / 2);
      const nodeId = `channel-${ch.name}`;

      n.push({
        id: nodeId,
        type: "channel",
        position: { x: startX + i * channelSpacing, y: 40 },
        data: {
          label: ch.name,
          connected: ch.connected,
        },
      });

      // Connect to agent if bound
      if (ch.agentId) {
        e.push({
          id: `edge-ch-${ch.name}-${ch.agentId}`,
          source: nodeId,
          target: `agent-${ch.agentId}`,
          style: { stroke: "#3f3f46" },
        });
      }
    });

    return { nodes: n, edges: e };
  }, [agents, cronJobs, channels, sessionCounts]);

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      if (node.type === "agent") {
        const agentId = (node.data as { agentId: string }).agentId;
        router.push(`/sessions?agent=${agentId}`);
      }
    },
    [router]
  );

  return (
    <div className="h-[400px] w-full rounded-xl border border-zinc-800/80 bg-zinc-950/50 ring-1 ring-inset ring-white/5 relative overflow-hidden shadow-inner">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={onNodeClick}
        fitView
        proOptions={{ hideAttribution: true }}
        minZoom={0.3}
        maxZoom={1.5}
      >
        <Background color="#3f3f46" gap={20} size={1} />
      </ReactFlow>
    </div>
  );
}
