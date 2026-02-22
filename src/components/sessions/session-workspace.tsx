import { useState, useMemo } from "react";
import { Transcript } from "./transcript";
import { ConfigPanel } from "./config-panel";
import { OrchestrationPanel } from "./orchestration-panel";
import { ControlsBar } from "./controls-bar";
import { cn } from "@/lib/utils";
import { parseEvents, ToolCallPayload, DelegationPayload, ParsedEvent } from "@/lib/normalize-content";
import { CodeBlock } from "@/components/ui/code-block";
import { Loader2, Wrench } from "lucide-react";

interface Message {
  role: string;
  content?: unknown;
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

const tabs = ["Context", "Config", "Orchestration"] as const;
type Tab = (typeof tabs)[number];

function ActiveContextPanel({ activeContext }: { activeContext: ParsedEvent | null }) {
  if (!activeContext) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <div className="text-zinc-500 mb-2">
          <Wrench className="h-8 w-8 mx-auto opacity-20" />
        </div>
        <p className="text-sm text-zinc-400">No active background operations.</p>
      </div>
    );
  }

  const { type, payload } = activeContext;

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-zinc-800 bg-zinc-900/50">
        <h3 className="text-sm font-semibold text-zinc-200 flex items-center gap-2">
          <Loader2 className="h-4 w-4 text-indigo-400 animate-spin" />
          Active Operation
        </h3>
        <p className="text-xs text-zinc-500 mt-1">The agent is currently executing a slow task.</p>
      </div>
      <div className="p-4 flex-1 overflow-auto">
        <div className="mb-4">
          <div className="text-xs text-zinc-500 uppercase tracking-wider mb-2 font-semibold">
            Type
          </div>
          <div className="text-sm bg-zinc-900 border border-zinc-800 px-3 py-2 rounded-md text-zinc-300 font-mono">
            {type === "tool_call" ? "Tool Execution" : "Sub-Agent Delegation"}
          </div>
        </div>
        <div>
          <div className="text-xs text-zinc-500 uppercase tracking-wider mb-2 font-semibold">
            Payload
          </div>
          <CodeBlock language="json" value={JSON.stringify(payload, null, 2)} />
        </div>
      </div>
    </div>
  );
}

export function SessionWorkspace({
  session,
  messages,
  isLoadingMessages,
}: SessionWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<Tab>("Context");

  // T012: Derive currently active tool/delegation
  const activeContext = useMemo(() => {
    if (!messages || messages.length === 0) return null;

    const allEvents = messages.flatMap((msg, i) =>
      parseEvents(msg.content ?? msg.text, msg.ts ? String(msg.ts) : `msg-${i}`)
    );

    // Find last tool call
    const lastToolCall = allEvents.filter(e => e.type === "tool_call").pop();
    if (lastToolCall) {
      // Check if there is a result for it
      const hasResult = allEvents.some(e => e.type === "tool_result" && e.id === lastToolCall.id);
      if (!hasResult) return lastToolCall;
    }

    // Alternatively, check last delegation 
    const lastDelegation = allEvents.filter(e => e.type === "delegation").pop();
    if (lastDelegation && (lastDelegation.payload as DelegationPayload).status !== "completed") {
      return lastDelegation;
    }

    return null;
  }, [messages]);

  return (
    <div className="flex h-full w-full gap-0 overflow-hidden bg-zinc-950">
      {/* Transcript — left side */}
      <div className="flex flex-1 min-w-0 flex-col border-r border-zinc-800">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-800 bg-zinc-950 px-6">
          <div className="flex flex-col">
            <h2 className="text-sm font-semibold text-zinc-100">{session.label ?? session.key}</h2>
            <span className="text-[10px] text-zinc-500 font-mono">{session.key}</span>
          </div>
        </div>
        <div className="flex-1 min-h-0 relative">
          <Transcript messages={messages} isLoading={isLoadingMessages} />
        </div>
        <ControlsBar sessionKey={session.key} />
      </div>

      {/* Context panel — right side */}
      <div className="w-80 shrink-0 flex flex-col bg-zinc-900/30">
        {/* Tabs */}
        <div className="flex h-10 items-center border-b border-zinc-800 bg-zinc-900/50 px-2 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap",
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
          {activeTab === "Context" && <ActiveContextPanel activeContext={activeContext} />}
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
