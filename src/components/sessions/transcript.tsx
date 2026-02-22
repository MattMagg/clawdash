"use client";

import { useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CodeBlock } from "@/components/ui/code-block";
import { User, Cpu, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";
import { parseEvents, ParsedEvent, DelegationPayload, ThoughtPayload, ToolCallPayload, ApprovalPayload } from "@/lib/normalize-content";
import { SubAgentDelegationBlock } from "@/components/sessions/orchestration/sub-agent-delegation-block";
import { DeepThoughtBlock } from "@/components/sessions/orchestration/deep-thought-block";
import { ToolExecutionCard } from "@/components/sessions/orchestration/tool-execution-card";
import { HitlApprovalCard } from "@/components/sessions/orchestration/hitl-approval-card";

interface Message {
  role: string;
  content?: unknown;
  text?: string;
  ts?: number;
}

interface TranscriptProps {
  messages: Message[];
  isLoading?: boolean;
}

function renderMessageContent(content: string) {
  if (!content) return <span className="text-zinc-600 italic">empty</span>;

  // Simple regex to split by code blocks: ```lang\ncode\n```
  const parts = content.split(/(```[\s\S]*?```)/g);

  return parts.map((part, i) => {
    if (part.startsWith("```") && part.endsWith("```")) {
      const match = part.match(/^```(\w+)?\n([\s\S]*?)```$/);
      if (match) {
        const [, lang, code] = match;
        return (
          <div key={i} className="my-4">
            <CodeBlock language={lang || "text"} value={code.trim()} />
          </div>
        );
      }
      // If regex fails but it's a code block, fallback
      const raw = part.replace(/^```(\w+)?\n/, "").replace(/```$/, "");
      return (
        <div key={i} className="my-4">
          <CodeBlock language="text" value={raw.trim()} />
        </div>
      );
    }

    // Render normal text
    return (
      <div key={i} className="whitespace-pre-wrap leading-relaxed">
        {part}
      </div>
    );
  });
}

/** T004 & T005: EventRouter for ParsedEvents */
function EventRenderer({ event }: { event: ParsedEvent }) {
  switch (event.type) {
    case "text":
      return renderMessageContent(String(event.payload));
    case "thought":
      return <DeepThoughtBlock payload={event.payload as ThoughtPayload} />;
    case "tool_call":
    case "tool_result":
      return (
        <ToolExecutionCard
          payload={event.payload as ToolCallPayload}
          type={event.type as "tool_call" | "tool_result"}
        />
      );
    case "delegation":
      const delPayload = event.payload as DelegationPayload;
      return (
        <SubAgentDelegationBlock payload={delPayload}>
          {delPayload.nestedEvents && delPayload.nestedEvents.length > 0 && (
            delPayload.nestedEvents.map((nested) => (
              <EventRenderer key={nested.id} event={nested} />
            ))
          )}
        </SubAgentDelegationBlock>
      );
    case "approval":
      return <HitlApprovalCard payload={event.payload as ApprovalPayload} />;
    case "unknown":
    default:
      // T005: Error boundary fallback (Raw Event card)
      return (
        <div className="my-2 p-3 bg-red-950/10 rounded-md border border-red-900/30">
          <div className="text-xs text-red-400 mb-2 font-semibold uppercase tracking-wider flex items-center gap-2">
            Unrecognized Payload
          </div>
          <CodeBlock language="json" value={JSON.stringify(event.payload, null, 2)} />
        </div>
      );
  }
}

export function Transcript({ messages, isLoading }: TranscriptProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  return (
    <ScrollArea className="h-full">
      <div className="flex flex-col mx-auto max-w-3xl pb-8 pt-4">
        {isLoading && messages.length === 0 && (
          <p className="text-sm text-zinc-500 text-center py-8">
            Loading transcript...
          </p>
        )}
        {!isLoading && messages.length === 0 && (
          <p className="text-sm text-zinc-500 text-center py-8">
            Let&apos;s get started. Send a message below.
          </p>
        )}
        {messages.map((msg, i) => {
          const isUser = msg.role === "user";
          const isSystem = msg.role === "system";

          const rawPayload = msg.content ?? msg.text;
          const events = parseEvents(rawPayload, msg.ts ? String(msg.ts) : `msg-${i}`);

          return (
            <div
              key={`${msg.role}-${msg.ts ?? i}-${i}`}
              className={cn(
                "group flex gap-4 px-4 py-6 transition-colors hover:bg-zinc-900/50",
                isSystem && "opacity-60"
              )}
            >
              {/* Avatar Column */}
              <div className="shrink-0 mt-1">
                {isUser ? (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-300 ring-1 ring-zinc-700">
                    <User className="h-4 w-4" />
                  </div>
                ) : isSystem ? (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-950/50 text-amber-500 ring-1 ring-amber-900/50">
                    <Terminal className="h-4 w-4" />
                  </div>
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-950/50 text-blue-400 ring-1 ring-blue-900/50">
                    <Cpu className="h-4 w-4" />
                  </div>
                )}
              </div>

              {/* Message Content Column */}
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "text-sm font-medium",
                      isUser && "text-zinc-200",
                      isSystem && "text-amber-500",
                      !isUser && !isSystem && "text-blue-400"
                    )}
                  >
                    {isUser ? "You" : isSystem ? "System" : "Assistant"}
                  </span>
                  {msg.ts && (
                    <span className="text-xs text-zinc-600 opacity-0 transition-opacity group-hover:opacity-100">
                      {new Date(msg.ts).toLocaleTimeString()}
                    </span>
                  )}
                </div>
                <div className="text-sm text-zinc-300 break-words flex flex-col gap-1">
                  {events.length === 0 ? (
                    <span className="text-zinc-600 italic">empty</span>
                  ) : (
                    events.map((event) => (
                      <EventRenderer key={event.id} event={event} />
                    ))
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </ScrollArea>
  );
}
