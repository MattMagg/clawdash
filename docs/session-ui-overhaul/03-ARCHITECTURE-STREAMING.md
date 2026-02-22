# 03 — Architecture: Streaming Pipeline

## Problem

The gateway already emits `chat` events with `state: "delta"` for streaming chunks. The server captures them in the EventCollector but never forwards them to the client. The UI polls `chat.history` on a 5-second cycle and only renders completed messages.

## Solution: Server-Sent Events (SSE) Bridge

### Why SSE Over tRPC Subscriptions

tRPC v11 supports subscriptions via WebSocket transport, but Claw Dash uses `httpBatchLink` (HTTP batch transport). Adding a WebSocket transport alongside it introduces complexity (dual transports, port sharing). A dedicated SSE endpoint is simpler, works with the existing HTTP server, and provides the same real-time capability.

### Architecture

```
Gateway (WebSocket)
    │
    ├─ EventFrame { event: "chat", payload: ChatEvent }
    │
    ▼
server.ts → gateway.on("event:chat", ...)
    │
    ├─ EventCollector (existing — for activity stream)
    │
    ├─ ChatStreamBroker (NEW)
    │   ├─ Map<sessionKey, Set<subscriber>>
    │   └─ subscriber = (event: ChatEvent) => void
    │
    ▼
/api/sessions/[key]/stream (NEW SSE endpoint)
    │
    ├─ Response headers: Content-Type: text/event-stream
    ├─ Each chat event → SSE message: data: JSON.stringify(chatEvent)\n\n
    ├─ Heartbeat every 15s: :ping\n\n
    └─ Cleanup on connection close
    │
    ▼
useSessionStream() hook (NEW)
    │
    ├─ EventSource connection to /api/sessions/[key]/stream
    ├─ Parses SSE messages → ChatEvent objects
    ├─ Updates local message state via reducer
    └─ Falls back to polling if SSE fails
```

### New Files

#### 1. `src/lib/chat-stream-broker.ts`

```typescript
import type { ChatEvent } from "@/lib/gateway/types";

type Subscriber = (event: ChatEvent) => void;

export class ChatStreamBroker {
  private subscribers = new Map<string, Set<Subscriber>>();

  subscribe(sessionKey: string, fn: Subscriber): () => void {
    if (!this.subscribers.has(sessionKey)) {
      this.subscribers.set(sessionKey, new Set());
    }
    this.subscribers.get(sessionKey)!.add(fn);
    return () => {
      this.subscribers.get(sessionKey)?.delete(fn);
      if (this.subscribers.get(sessionKey)?.size === 0) {
        this.subscribers.delete(sessionKey);
      }
    };
  }

  publish(event: ChatEvent): void {
    const subs = this.subscribers.get(event.sessionKey);
    if (subs) {
      for (const fn of subs) fn(event);
    }
  }
}

// Singleton
let broker: ChatStreamBroker | undefined;
export function getBroker(): ChatStreamBroker {
  if (!broker) {
    broker = (globalThis as any).__clawDashBroker ??= new ChatStreamBroker();
  }
  return broker;
}
```

#### 2. `src/app/api/sessions/[key]/stream/route.ts`

```typescript
import { getBroker } from "@/lib/chat-stream-broker";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string }> }
) {
  const { key } = await params;
  const sessionKey = decodeURIComponent(key);
  const broker = getBroker();

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      const send = (data: string) => {
        controller.enqueue(encoder.encode(`data: ${data}\n\n`));
      };

      // Subscribe to chat events for this session
      const unsub = broker.subscribe(sessionKey, (event) => {
        send(JSON.stringify(event));
      });

      // Heartbeat to keep connection alive
      const heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode(":ping\n\n"));
      }, 15_000);

      // Cleanup on abort
      request.signal.addEventListener("abort", () => {
        unsub();
        clearInterval(heartbeat);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
```

#### 3. Wire broker in `server.ts`

```typescript
// Add to server.ts after existing event handler:
import { getBroker } from "./src/lib/chat-stream-broker";

// Inside app.prepare().then(() => { ... })
const broker = getBroker();

gateway.on("event:chat", (payload: unknown) => {
  const chatEvent = payload as ChatEvent;
  if (chatEvent.sessionKey) {
    broker.publish(chatEvent);
  }
});
```

#### 4. `src/hooks/use-session-stream.ts` (Client-Side)

```typescript
"use client";

import { useEffect, useReducer, useCallback, useRef } from "react";
import type { ChatEvent } from "@/lib/gateway/types";
import { parseEvents, type ParsedEvent } from "@/lib/normalize-content";

interface StreamState {
  /** Currently streaming run, if any */
  activeRunId: string | null;
  /** Accumulated delta text for the active run */
  streamingContent: string;
  /** Parsed events from streaming content (updated as deltas arrive) */
  streamingEvents: ParsedEvent[];
  /** Whether a run is actively streaming */
  isStreaming: boolean;
  /** Last completed run's sequence number (for invalidation) */
  lastCompletedSeq: number;
}

type StreamAction =
  | { type: "delta"; event: ChatEvent }
  | { type: "final"; event: ChatEvent }
  | { type: "error"; event: ChatEvent }
  | { type: "aborted"; event: ChatEvent }
  | { type: "reset" };

function streamReducer(state: StreamState, action: StreamAction): StreamState {
  switch (action.type) {
    case "delta": {
      const content = extractTextFromMessage(action.event.message);
      const newContent = state.streamingContent + content;
      return {
        ...state,
        activeRunId: action.event.runId,
        streamingContent: newContent,
        streamingEvents: parseEvents(newContent, `stream-${action.event.runId}`),
        isStreaming: true,
      };
    }
    case "final":
      return {
        activeRunId: null,
        streamingContent: "",
        streamingEvents: [],
        isStreaming: false,
        lastCompletedSeq: action.event.seq,
      };
    case "error":
    case "aborted":
      return {
        activeRunId: null,
        streamingContent: "",
        streamingEvents: [],
        isStreaming: false,
        lastCompletedSeq: state.lastCompletedSeq,
      };
    case "reset":
      return initialStreamState;
  }
}

const initialStreamState: StreamState = {
  activeRunId: null,
  streamingContent: "",
  streamingEvents: [],
  isStreaming: false,
  lastCompletedSeq: 0,
};

function extractTextFromMessage(message: unknown): string {
  if (typeof message === "string") return message;
  if (message && typeof message === "object" && "text" in message) {
    return String((message as { text: unknown }).text);
  }
  if (Array.isArray(message)) {
    return message
      .filter((b) => typeof b === "object" && b?.type === "text")
      .map((b) => b.text ?? "")
      .join("");
  }
  return "";
}

export function useSessionStream(sessionKey: string) {
  const [state, dispatch] = useReducer(streamReducer, initialStreamState);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!sessionKey) return;

    const url = `/api/sessions/${encodeURIComponent(sessionKey)}/stream`;
    const es = new EventSource(url);
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const chatEvent = JSON.parse(event.data) as ChatEvent;
        switch (chatEvent.state) {
          case "delta":
            dispatch({ type: "delta", event: chatEvent });
            break;
          case "final":
            dispatch({ type: "final", event: chatEvent });
            break;
          case "error":
            dispatch({ type: "error", event: chatEvent });
            break;
          case "aborted":
            dispatch({ type: "aborted", event: chatEvent });
            break;
        }
      } catch {
        // Ignore parse errors (heartbeats, malformed)
      }
    };

    es.onerror = () => {
      // EventSource auto-reconnects. No action needed.
    };

    return () => {
      es.close();
      eventSourceRef.current = null;
      dispatch({ type: "reset" });
    };
  }, [sessionKey]);

  return state;
}
```

### Integration with Existing React Query Polling

The SSE stream **supplements** polling — it does not replace it. The flow:

1. **User sends message** → optimistic user message added to local state
2. **SSE delivers deltas** → `StreamingMessage` component renders incrementally
3. **SSE delivers `final`** → `lastCompletedSeq` increments
4. **React Query poll** fires → fetches full `chat.history` → merges with local state
5. **Streaming state resets** → `StreamingMessage` unmounts, completed message renders from history

This guarantees eventual consistency: if SSE drops a delta, the next poll catches it. If SSE delivers everything, the poll is a no-op (data unchanged).

### Fallback Behavior

If the SSE endpoint returns a non-200 status or the EventSource fails to connect:
- The hook still provides `isStreaming: false`
- Polling continues at 5-second intervals (existing behavior)
- No error is shown to the user — degraded but functional

### Performance Considerations

- **One EventSource per open session workspace.** Closed when navigating away.
- **Broker cleanup:** Subscribers auto-remove on connection close. No memory leak.
- **No message buffering in broker.** Deltas are fire-and-forget. Missed deltas are recovered via history poll.
- **Heartbeat at 15s** prevents proxy/load-balancer timeouts.
