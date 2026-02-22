"use client";

import { useEffect, useRef, useContext, useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CodeBlock } from "@/components/ui/code-block";
import { User, Cpu, Terminal, Copy, Check, ArrowDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { SessionStreamContext } from "@/hooks/use-session-stream";
import { parseEvents, ParsedEvent, DelegationPayload, ThoughtPayload, ToolCallPayload, ApprovalPayload } from "@/lib/normalize-content";
import { SubAgentDelegationBlock } from "@/components/sessions/orchestration/sub-agent-delegation-block";
import { DeepThoughtBlock } from "@/components/sessions/orchestration/deep-thought-block";
import { ToolExecutionCard } from "@/components/sessions/orchestration/tool-execution-card";
import { HitlApprovalCard } from "@/components/sessions/orchestration/hitl-approval-card";
import { UnknownPayloadCard } from "@/components/sessions/orchestration/unknown-payload-card";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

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

import type { Components } from "react-markdown";

function MarkdownContent({ content }: { content: string }) {
  if (!content) return <span className="text-zinc-600 italic">empty</span>;

  /* eslint-disable @typescript-eslint/no-unused-vars */
  const components: Components = {
    code(props) {
      const { className, children, node, ...rest } = props;
      const match = /language-(\w+)/.exec(className || "");
      const isInline = (props as any).inline || !match;
      if (!isInline && match) {
        return (
          <div className="my-4">
            <CodeBlock language={match[1]} value={String(children).replace(/\n$/, "")} />
          </div>
        );
      }
      return (
        <code className={cn("bg-zinc-800/80 rounded mt-0.5 px-1.5 py-0.5 text-zinc-200 font-mono text-[0.85em]", className)} {...props}>
          {children}
        </code>
      );
    },
    a: ({ node, ref, ...rest }) => (
      <a className="text-blue-400 hover:text-blue-300 underline underline-offset-2 transition-colors" target="_blank" rel="noreferrer" {...rest} />
    ),
    table: ({ node, ref, ...rest }) => (
      <div className="my-4 w-full overflow-x-auto rounded-md border border-zinc-800">
        <table className="w-full text-sm text-left text-zinc-300" {...rest} />
      </div>
    ),
    thead: ({ node, ref, ...rest }) => <thead className="text-xs uppercase bg-zinc-900/50 text-zinc-400 border-b border-zinc-800" {...rest} />,
    th: ({ node, ref, ...rest }) => <th className="px-4 py-3 font-medium" {...rest} />,
    td: ({ node, ref, ...rest }) => <td className="px-4 py-3 border-b border-zinc-800/50 last:border-0" {...rest} />,
    p: ({ node, ref, ...rest }) => <p className="mb-4 leading-relaxed last:mb-0" {...rest} />,
    ul: ({ node, ref, ...rest }) => <ul className="list-disc pl-6 mb-4 last:mb-0 space-y-1" {...rest} />,
    ol: ({ node, ref, ...rest }) => <ol className="list-decimal pl-6 mb-4 last:mb-0 space-y-1" {...rest} />,
    li: ({ node, ref, ...rest }) => <li className="pl-1 leading-relaxed" {...rest} />,
    h1: ({ node, ref, ...rest }) => <h1 className="text-xl font-bold mb-4 mt-6 first:mt-0 text-zinc-100" {...rest} />,
    h2: ({ node, ref, ...rest }) => <h2 className="text-lg font-bold mb-3 mt-6 first:mt-0 text-zinc-100" {...rest} />,
    h3: ({ node, ref, ...rest }) => <h3 className="text-base font-semibold mb-3 mt-4 first:mt-0 text-zinc-200" {...rest} />,
    h4: ({ node, ref, ...rest }) => <h4 className="text-sm font-semibold mb-2 mt-4 first:mt-0 text-zinc-200" {...rest} />,
    blockquote: ({ node, ref, ...rest }) => <blockquote className="border-l-2 border-zinc-700 pl-4 italic text-zinc-400 mb-4" {...rest} />,
    hr: ({ node, ref, ...rest }) => <hr className="border-zinc-800 my-6" {...rest} />,
  };
  /* eslint-enable @typescript-eslint/no-unused-vars */

  return (
    <div className="max-w-none break-words">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}

function EventRenderer({ event }: { event: ParsedEvent }) {
  switch (event.type) {
    case "text":
      return <MarkdownContent content={String(event.payload)} />;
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
      return <UnknownPayloadCard payload={event.payload} />;
  }
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      className="text-zinc-500 hover:text-zinc-300 transition-colors ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100 focus:opacity-100"
      aria-label="Copy message"
    >
      {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
    </button>
  );
}

export function Transcript({ messages, isLoading }: TranscriptProps) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const streamCtx = useContext(SessionStreamContext);
  const streamState = streamCtx?.state;
  const [isAtBottom, setIsAtBottom] = useState(true);

  useEffect(() => {
    if (!bottomRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsAtBottom(entry.isIntersecting);
      },
      { root: null, rootMargin: "0px", threshold: 0 }
    );
    observer.observe(bottomRef.current);
    return () => observer.disconnect();
  }, []);

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isAtBottom) {
      scrollToBottom();
    }
  }, [messages.length, streamState?.streamingContent, isAtBottom]);

  return (
    <div className="relative h-full w-full">
      <ScrollArea className="h-full" ref={scrollAreaRef}>
        <div className="flex flex-col mx-auto max-w-3xl pb-8 pt-4 px-2">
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

            // Extract raw text for copy plugin
            let rawTextForCopy = "";
            try {
              rawTextForCopy = typeof rawPayload === "string" ? rawPayload : JSON.stringify(rawPayload, null, 2);
            } catch {
              rawTextForCopy = "Unable to stringify content";
            }

            return (
              <div
                key={`${msg.role}-${msg.ts ?? i}-${i}`}
                className={cn(
                  "group flex gap-4 px-2 py-6 transition-colors hover:bg-zinc-900/40 rounded-xl",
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
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-950/50 text-indigo-400 ring-1 ring-indigo-900/50 shadow-[0_0_10px_rgba(99,102,241,0.2)]">
                      <Cpu className="h-4 w-4" />
                    </div>
                  )}
                </div>

                {/* Message Content Column */}
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex items-center gap-3">
                    <span
                      className={cn(
                        "text-sm font-semibold",
                        isUser && "text-zinc-200",
                        isSystem && "text-amber-500",
                        !isUser && !isSystem && "text-indigo-400"
                      )}
                    >
                      {isUser ? "You" : isSystem ? "System" : "Assistant"}
                    </span>
                    {msg.ts && (
                      <span className="text-xs text-zinc-500 font-medium tracking-wide">
                        {new Date(msg.ts).toLocaleTimeString()}
                      </span>
                    )}
                    <CopyButton text={rawTextForCopy} />
                  </div>
                  <div className="text-sm text-zinc-300 break-words flex flex-col gap-3">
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

          {/* Streaming Message Bubble */}
          {streamState?.isStreaming && (
            <div className="group flex gap-4 px-2 py-6 transition-colors hover:bg-zinc-900/40 rounded-xl">
              {/* Avatar */}
              <div className="shrink-0 mt-1">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-950/50 text-indigo-400 ring-1 ring-indigo-900/50 shadow-[0_0_10px_rgba(99,102,241,0.2)]">
                  <Cpu className="h-4 w-4" />
                </div>
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-indigo-400">
                    Assistant
                  </span>
                  <span className="text-xs text-indigo-400/80 font-medium tracking-wide flex items-center">
                    <span className="inline-block w-2 h-2 rounded-full bg-indigo-500 animate-pulse mr-2" />
                    Streaming...
                  </span>
                </div>
                <div className="text-sm text-zinc-300 break-words flex flex-col gap-3">
                  {streamState.streamingContent ? (
                    <div className="whitespace-pre-wrap leading-relaxed max-w-none prose prose-invert">
                      <MarkdownContent content={streamState.streamingContent} />
                      <span className="inline-block w-2 h-4 ml-1 bg-zinc-400 animate-pulse align-middle" />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-zinc-500 italic my-4 px-1">
                      <span className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-zinc-500 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-zinc-400"></span>
                      </span>
                      Agent is thinking...
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} className="h-4 w-full" />
        </div>
      </ScrollArea>

      {!isAtBottom && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 transition-all duration-300 animate-in fade-in slide-in-from-bottom-5">
          <button
            onClick={scrollToBottom}
            className="flex items-center gap-2 rounded-full bg-zinc-800/95 backdrop-blur-sm border border-zinc-700/80 px-4 py-2 text-xs font-semibold text-zinc-200 shadow-xl hover:bg-zinc-700 hover:text-white transition-all hover:scale-105 active:scale-95"
          >
            <ArrowDown className="h-4 w-4" />
            Scroll to bottom
          </button>
        </div>
      )}
    </div>
  );
}
