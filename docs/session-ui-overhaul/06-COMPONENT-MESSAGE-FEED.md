# 06 — Component Spec: Message Feed

## Current State

`transcript.tsx` — 191 lines. ScrollArea with message rows. Each message parsed via `parseEvents()` → `EventRenderer` switch. Minimal markdown (code blocks only). No streaming message. Red error boundaries for unknown payloads.

## Target Architecture

```
<MessageFeed>                          // Replaces Transcript
  ├─ <EmptyState />                    // When no messages
  ├─ <MessageRow />                    // Per-message container (avatar + content column)
  │   ├─ <MessageAvatar />             // Role-based avatar
  │   ├─ <MessageHeader />             // Role name + timestamp + actions
  │   └─ <MessageContent />            // Event renderer
  │       ├─ <TextBlock />             // Rich markdown rendering
  │       ├─ <ThinkingBlock />         // Collapsible thinking/reasoning
  │       ├─ <ToolCallBlock />         // Tool invocation card
  │       ├─ <ToolResultBlock />       // Tool result card (animated expand)
  │       ├─ <DelegationBlock />       // Sub-agent delegation with nested events
  │       ├─ <ApprovalBlock />         // HITL approval card
  │       └─ <UnknownBlock />          // Graceful fallback (NOT red error)
  ├─ <StreamingMessage />              // Actively streaming assistant response
  │   ├─ <StreamingIndicator />        // Pulsing dots / "Thinking..."
  │   └─ <MessageContent />            // Same renderer, fed streaming events
  └─ <ScrollToBottom />                // Floating button when scrolled up
```

## File: `src/components/sessions/message-feed.tsx`

### Props

```typescript
interface MessageFeedProps {
  messages: Message[];
  streamingEvents: ParsedEvent[];
  isStreaming: boolean;
  isLoadingHistory: boolean;
  isSending: boolean;
}
```

### Scroll Management

**Install `use-stick-to-bottom`** (2.3KB, zero dependencies):

```typescript
import { useStickToBottom } from "use-stick-to-bottom";

const { scrollRef, contentRef, isAtBottom, scrollToBottom } = useStickToBottom();
```

- `scrollRef` → outer ScrollArea container
- `contentRef` → inner message list div
- `isAtBottom` → boolean, controls scroll-to-bottom button visibility
- `scrollToBottom()` → programmatic scroll

**Scroll-to-bottom button:** Fixed-position at bottom-center of feed, visible only when `!isAtBottom`. Shows unread count if messages arrived while scrolled up.

### TextBlock — Rich Markdown

Replace `renderMessageContent()` with a proper markdown renderer.

**Install `react-markdown` + `remark-gfm` + `rehype-highlight`:**

```typescript
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";

function TextBlock({ content }: { content: string }) {
  // Strip internal routing tags before rendering
  const cleaned = content.replace(/^\[\[[\w.:_-]+\]\]\s*/g, "");

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeHighlight]}
      components={{
        code: CodeBlockOrInline,
        pre: ({ children }) => <>{children}</>,
        a: ({ href, children }) => (
          <a href={href} target="_blank" rel="noopener noreferrer"
            className="text-blue-400 underline hover:text-blue-300">
            {children}
          </a>
        ),
        table: ({ children }) => (
          <div className="overflow-x-auto my-3">
            <table className="min-w-full border border-zinc-700 text-sm">
              {children}
            </table>
          </div>
        ),
      }}
      className="prose prose-invert prose-sm max-w-none
        prose-headings:text-zinc-200 prose-p:text-zinc-300 prose-p:leading-relaxed
        prose-code:text-emerald-400 prose-code:bg-zinc-800 prose-code:px-1 prose-code:rounded
        prose-pre:bg-zinc-900 prose-pre:border prose-pre:border-zinc-800
        prose-li:text-zinc-300 prose-strong:text-zinc-100"
    />
  );
}
```

**Tag stripping regex:** `^\[\[[\w.:_-]+\]\]\s*` — removes `[[reply_to_current]]`, `[[agent:delegated_task]]`, etc. from the beginning of text content. Applied before markdown parsing.

### ThinkingBlock — Replaces DeepThoughtBlock

Handles both `<think>` tag extraction (existing) AND structured `{ type: "thinking", thinking: "..." }` payloads (currently unhandled).

```typescript
function ThinkingBlock({ payload }: { payload: ThoughtPayload }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="my-2 rounded-lg border border-zinc-800 bg-zinc-900/50 overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center gap-2 px-3 py-2 text-xs text-zinc-400
          hover:bg-zinc-800/50 transition-colors"
      >
        <ChevronRight className={cn("h-3 w-3 transition-transform", isOpen && "rotate-90")} />
        <Brain className="h-3.5 w-3.5 text-purple-400/70" />
        <span className="font-medium">Thinking</span>
        {payload.tokenCountEstimate && (
          <span className="ml-auto text-zinc-600">
            ~{payload.tokenCountEstimate.toLocaleString()} tokens
          </span>
        )}
      </button>
      {isOpen && (
        <div className="px-3 pb-3 pt-1 border-t border-zinc-800/50">
          <p className="text-xs text-zinc-500 leading-relaxed italic whitespace-pre-wrap font-mono">
            {payload.rawText}
          </p>
        </div>
      )}
    </div>
  );
}
```

### ToolCallBlock & ToolResultBlock

Keep existing `ToolExecutionCard` structure but add:

1. **Animated expand/collapse** via CSS `grid-template-rows: 0fr` → `1fr` transition (no Framer Motion dependency needed).
2. **Argument rendering:** Display as key-value table for simple args, JSON for complex nested objects (matches agent-chat-ui pattern).
3. **Tool result truncation:** Collapse results longer than 4 lines. Show "Show more" toggle.
4. **Status indicator:** Spinning icon while tool is executing (no result yet), checkmark when complete, X when errored.

### UnknownBlock — Graceful Fallback

Replace the red error boundary with a neutral, informational display:

```typescript
function UnknownBlock({ payload }: { payload: unknown }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const json = JSON.stringify(payload, null, 2);
  const isLarge = json.length > 500;

  return (
    <div className="my-2 rounded-lg border border-zinc-800 bg-zinc-900/30 overflow-hidden">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center gap-2 px-3 py-2 text-xs text-zinc-500
          hover:bg-zinc-800/30 transition-colors"
      >
        <FileJson className="h-3.5 w-3.5" />
        <span>Gateway Payload</span>
        <ChevronRight className={cn("h-3 w-3 ml-auto transition-transform", isExpanded && "rotate-90")} />
      </button>
      {isExpanded && (
        <div className="px-3 pb-3 border-t border-zinc-800/30">
          <CodeBlock
            language="json"
            value={isLarge && !isExpanded ? json.slice(0, 500) + "\n..." : json}
          />
        </div>
      )}
    </div>
  );
}
```

**Key change:** No red coloring. No "UNRECOGNIZED" label. Neutral zinc tones. Collapsed by default. This is an operator tool — unknown payloads are informational, not errors.

### StreamingMessage

Renders while `isStreaming` is true. Placed after the last completed message.

```typescript
function StreamingMessage({ events, isStreaming }: { events: ParsedEvent[]; isStreaming: boolean }) {
  return (
    <MessageRow role="assistant" isStreaming>
      {events.length === 0 ? (
        <StreamingIndicator />
      ) : (
        events.map((event) => <EventRenderer key={event.id} event={event} />)
      )}
      {isStreaming && events.length > 0 && <StreamingCursor />}
    </MessageRow>
  );
}

function StreamingIndicator() {
  return (
    <div className="flex items-center gap-1.5 py-2">
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-1.5 w-1.5 rounded-full bg-zinc-500 animate-pulse"
            style={{ animationDelay: `${i * 150}ms` }}
          />
        ))}
      </div>
      <span className="text-xs text-zinc-500">Thinking...</span>
    </div>
  );
}

function StreamingCursor() {
  return (
    <span className="inline-block w-2 h-4 bg-zinc-400 animate-pulse ml-0.5 align-text-bottom" />
  );
}
```

### Message Actions (Hover Bar)

Each `MessageRow` gets a floating action bar on hover:

```
[Copy] [Copy as Markdown] — for assistant messages
```

Positioned top-right of the message content area. Uses `group-hover:opacity-100` pattern (same as timestamp currently).

Future additions (out of scope for this iteration): Edit, Regenerate, Fork.

### normalize-content.ts Updates

Add handling for currently-unhandled payload types:

```typescript
// In parseObjectEvent():

// Handle Claude extended thinking format
if (obj.type === "thinking") {
  events.push({
    id: `${fallbackId}-thought-${idx}`,
    type: "thought",
    payload: {
      rawText: String(obj.thinking ?? obj.content ?? ""),
      tokenCountEstimate: undefined,
    } as ThoughtPayload,
  });
  return;
}

// Handle text content blocks explicitly
if (obj.type === "text" && !("text" in obj)) {
  // { type: "text", content: "..." } variant
  events.push({
    id: `${fallbackId}-text-${idx}`,
    type: "text",
    payload: String(obj.content ?? ""),
  });
  return;
}

// Handle signature blocks (ignore — don't render)
if (obj.type === "signature") {
  return; // Skip entirely
}

// Handle status/progress events
if (obj.type === "status" || obj.type === "progress") {
  events.push({
    id: `${fallbackId}-text-${idx}`,
    type: "text",
    payload: String(obj.message ?? obj.text ?? obj.description ?? ""),
  });
  return;
}
```

### Dependencies to Add

```bash
npm install react-markdown remark-gfm rehype-highlight use-stick-to-bottom
```
