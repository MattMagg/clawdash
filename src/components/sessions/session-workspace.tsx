"use client";

import { useState } from "react";
import { Transcript } from "./transcript";
import { ConfigPanel } from "./config-panel";
import { OrchestrationPanel } from "./orchestration-panel";
import { ControlsBar } from "./controls-bar";
import { cn } from "@/lib/utils";

interface Message {
  role: string;
  content?: string;
  text?: string;
  ts?: number;
}

interface SessionData {
  key: string;
  label?: string;
  derivedTitle?: string;
  displayName?: string;
  model?: string;
  modelProvider?: string;
  thinkingLevel?: string;
  origin?: {
    label?: string;
    provider?: string;
    surface?: string;
    chatType?: string;
    from?: string;
    to?: string;
  };
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  contextTokens?: number;
  kind?: string;
  channel?: string;
  spawnedBy?: string;
  spawnDepth?: number;
}

interface SessionWorkspaceProps {
  session: SessionData;
  messages: Message[];
  isLoadingMessages?: boolean;
}

const tabs = ["Config", "Orchestration"] as const;
type Tab = (typeof tabs)[number];

export function SessionWorkspace({
  session,
  messages,
  isLoadingMessages,
}: SessionWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<Tab>("Config");

  return (
    <div className="flex h-full gap-0 overflow-hidden rounded-lg border border-zinc-800">
      {/* Transcript — left side */}
      <div className="flex-1 min-w-0 border-r border-zinc-800 flex flex-col">
        <div className="flex h-10 items-center border-b border-zinc-800 bg-zinc-900/50 px-4 shrink-0">
          <h3 className="text-xs font-medium text-zinc-400">Transcript</h3>
        </div>
        <div className="flex-1 min-h-0">
          <Transcript messages={messages} isLoading={isLoadingMessages} />
        </div>
        <ControlsBar sessionKey={session.key} />
      </div>

      {/* Context panel — right side */}
      <div className="w-80 shrink-0 flex flex-col bg-zinc-900/30">
        {/* Tabs */}
        <div className="flex h-10 items-center border-b border-zinc-800 bg-zinc-900/50 px-2">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "px-3 py-1.5 text-xs font-medium rounded-md transition-colors",
                activeTab === tab
                  ? "bg-zinc-800 text-zinc-200"
                  : "text-zinc-500 hover:text-zinc-300"
              )}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-auto">
          {activeTab === "Config" && <ConfigPanel session={session} />}
          {activeTab === "Orchestration" && (
            <OrchestrationPanel
              spawnedBy={session.spawnedBy}
              spawnDepth={session.spawnDepth}
              sessionKey={session.key}
            />
          )}
        </div>
      </div>
    </div>
  );
}
