"use client";

import { useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { normalizeContent } from "@/lib/normalize-content";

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

export function Transcript({ messages, isLoading }: TranscriptProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  return (
    <ScrollArea className="h-full">
      <div className="flex flex-col gap-3 p-4">
        {isLoading && messages.length === 0 && (
          <p className="text-sm text-zinc-500 text-center py-8">
            Loading transcript...
          </p>
        )}
        {!isLoading && messages.length === 0 && (
          <p className="text-sm text-zinc-500 text-center py-8">
            No messages yet
          </p>
        )}
        {messages.map((msg, i) => {
          const isUser = msg.role === "user";
          const isSystem = msg.role === "system";
          const content = normalizeContent(msg.content) || normalizeContent(msg.text);

          return (
            <div
              key={`${msg.role}-${msg.ts ?? i}-${i}`}
              className={cn(
                "rounded-lg px-4 py-3 text-sm",
                isUser && "bg-blue-950/30 border border-blue-900/40 ml-8",
                !isUser && !isSystem && "bg-zinc-800/50 border border-zinc-700/40 mr-8",
                isSystem && "bg-amber-950/20 border border-amber-900/30 text-xs text-zinc-500 mx-4"
              )}
            >
              <div className="mb-1 flex items-center gap-2">
                <span
                  className={cn(
                    "text-xs font-medium",
                    isUser ? "text-blue-400" : isSystem ? "text-amber-500" : "text-emerald-400"
                  )}
                >
                  {msg.role}
                </span>
                {msg.ts && (
                  <span className="text-xs text-zinc-600">
                    {new Date(msg.ts).toLocaleTimeString()}
                  </span>
                )}
              </div>
              <div className="whitespace-pre-wrap text-zinc-300 break-words">
                {content || <span className="text-zinc-600 italic">empty</span>}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </ScrollArea>
  );
}
