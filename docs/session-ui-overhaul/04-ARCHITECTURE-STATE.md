# 04 — Architecture: State Management

## Current State Model

```
React Query (trpc.sessions.history) → poll every 5s → messages[]
React Query (trpc.sessions.list) → poll every 5s → sessions[]
Local state (useState) → message input text, active tab
```

**Problem:** No local optimistic state. No streaming state. No event-driven invalidation.

## Target State Model

```
┌─────────────────────────────────────────────────────┐
│  SessionStreamProvider (context)                     │
│                                                      │
│  ┌─────────────────┐  ┌──────────────────────────┐  │
│  │ React Query     │  │ useSessionStream()        │  │
│  │ (history poll)  │  │ (SSE event stream)        │  │
│  │                 │  │                            │  │
│  │ messages[]      │  │ streamingContent: string   │  │
│  │ (completed)     │  │ streamingEvents: Event[]   │  │
│  │                 │  │ isStreaming: boolean        │  │
│  │                 │  │ activeRunId: string | null  │  │
│  └────────┬────────┘  └────────────┬───────────────┘  │
│           │                        │                   │
│           └──────┬─────────────────┘                   │
│                  ▼                                     │
│         mergedMessages[]                               │
│         (completed + optimistic + streaming)           │
│                  │                                     │
│                  ▼                                     │
│         <Transcript />                                 │
└─────────────────────────────────────────────────────┘
```

## SessionStreamProvider

Wraps the session workspace. Provides merged message state to all children.

### File: `src/providers/session-stream-provider.tsx`

```typescript
"use client";

import { createContext, useContext, useMemo, useCallback, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { useSessionStream, type StreamState } from "@/hooks/use-session-stream";
import { unwrapMessages } from "@/lib/gateway/unwrap";

interface OptimisticMessage {
  role: "user";
  content: string;
  ts: number;
  optimistic: true;
}

interface SessionStreamContextValue {
  /** Completed messages from chat.history */
  historyMessages: Message[];
  /** Optimistic user messages not yet in history */
  optimisticMessages: OptimisticMessage[];
  /** Streaming state from SSE */
  stream: StreamState;
  /** Merged array: history + optimistic + (streaming rendered separately) */
  messages: Message[];
  /** Send a message */
  sendMessage: (text: string, options?: SendOptions) => void;
  /** Abort the current run */
  abortRun: () => void;
  /** Whether a send is in flight */
  isSending: boolean;
  /** Whether history is loading */
  isLoadingHistory: boolean;
  /** Last mutation error */
  error: string | null;
  /** Clear error */
  clearError: () => void;
}

interface SendOptions {
  model?: string;
  thinkingLevel?: string;
  workflow?: string;
  skills?: string[];
  attachments?: Array<{ name: string; type: string; size: number; base64: string }>;
}

const SessionStreamContext = createContext<SessionStreamContextValue | null>(null);

export function useSessionStreamContext() {
  const ctx = useContext(SessionStreamContext);
  if (!ctx) throw new Error("useSessionStreamContext must be inside SessionStreamProvider");
  return ctx;
}

export function SessionStreamProvider({
  sessionKey,
  children,
}: {
  sessionKey: string;
  children: React.ReactNode;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [optimisticMessages, setOptimistic] = useState<OptimisticMessage[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Polling-based history
  const { data: historyData, isLoading: isLoadingHistory } = useQuery(
    trpc.sessions.history.queryOptions({ sessionKey, limit: 500 })
  );

  // SSE stream
  const stream = useSessionStream(sessionKey);

  // When stream completes a run, invalidate history to pick up the final message
  const prevSeqRef = useRef(0);
  useEffect(() => {
    if (stream.lastCompletedSeq > prevSeqRef.current) {
      prevSeqRef.current = stream.lastCompletedSeq;
      queryClient.invalidateQueries({ queryKey: trpc.sessions.history.queryKey() });
      // Clear optimistic messages — they should now be in history
      setOptimistic([]);
    }
  }, [stream.lastCompletedSeq]);

  const historyMessages = useMemo(() => unwrapMessages(historyData), [historyData]);

  // Merge: history + optimistic (streaming is rendered separately by Transcript)
  const messages = useMemo(() => {
    return [...historyMessages, ...optimisticMessages];
  }, [historyMessages, optimisticMessages]);

  // Send mutation
  const sendMutation = useMutation(
    trpc.sessions.send.mutationOptions({
      onSuccess: () => {
        setError(null);
        // Don't clear optimistic yet — wait for stream.lastCompletedSeq
      },
      onError: (err) => {
        setError(err.message ?? "Failed to send message");
        // Remove optimistic message on failure
        setOptimistic([]);
      },
    })
  );

  const sendMessage = useCallback((text: string, options?: SendOptions) => {
    // Add optimistic user message
    setOptimistic((prev) => [
      ...prev,
      { role: "user", content: text, ts: Date.now(), optimistic: true },
    ]);

    sendMutation.mutate({
      sessionKey,
      message: text,
      idempotencyKey: crypto.randomUUID(),
      ...options,
    });
  }, [sessionKey, sendMutation]);

  // Abort mutation
  const abortMutation = useMutation(
    trpc.sessions.abort.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.sessions.history.queryKey() });
      },
    })
  );

  const abortRun = useCallback(() => {
    abortMutation.mutate({ sessionKey });
  }, [sessionKey, abortMutation]);

  const value: SessionStreamContextValue = {
    historyMessages,
    optimisticMessages,
    stream,
    messages,
    sendMessage,
    abortRun,
    isSending: sendMutation.isPending,
    isLoadingHistory,
    error,
    clearError: () => setError(null),
  };

  return (
    <SessionStreamContext.Provider value={value}>
      {children}
    </SessionStreamContext.Provider>
  );
}
```

**Note:** The `useRef` import and the `useEffect` for invalidation need proper imports added. This is a spec, not copy-paste-ready code.

## Event-Driven Query Invalidation

Beyond the streaming pipeline, the gateway emits events that should trigger immediate query invalidation without waiting for the next poll cycle:

| Gateway Event | Invalidate Query | Reason |
|---------------|-----------------|--------|
| `chat` (state: `final`) | `sessions.history` | New message completed |
| `chat` (state: `error`) | `sessions.history` | Error message to display |
| `agent` | `agents.list` | Agent config changed |
| `health` | `system.health` | Health status changed |
| `cron` | `cron.list` | Cron job ran or changed |
| `presence` | `sessions.list` | Session activity changed |

For the MVP, only `chat` events need real-time invalidation (handled by the SSE stream + `lastCompletedSeq`). Other events can remain on polling.

## Optimistic Rendering Rules

1. **User message:** Appears instantly in transcript with no loading state. Role: `"user"`, content: the typed text.
2. **Assistant skeleton:** After sending, if `stream.isStreaming` is false and `isSending` is true, show a pulsing skeleton message bubble with "Thinking..." text.
3. **Streaming message:** When `stream.isStreaming` becomes true, replace skeleton with `StreamingMessage` component rendering `stream.streamingEvents`.
4. **Completion:** When `stream.isStreaming` flips to false and `lastCompletedSeq` increments, remove streaming message. History poll picks up the final message.
5. **De-duplication:** Optimistic user messages are cleared when history includes a message with matching content and a timestamp within 5 seconds.
