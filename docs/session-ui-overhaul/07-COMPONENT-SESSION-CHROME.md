# 07 — Component Spec: Session Chrome

"Chrome" = the non-content UI surrounding the message feed: header, sidebar, metadata panels.

## Session Header

### Current
```tsx
<h2>{session.label ?? session.key}</h2>
<span className="font-mono">{session.key}</span>
```
Always shows raw key. No agent info. No status indicators.

### Target

```
┌──────────────────────────────────────────────────────────────────────┐
│  🤖 Agent Name  ·  Session Title (editable)          ◉ Connected    │
│  sonnet-4.6  ·  thinking: high  ·  12.4k tokens      [⫶ Panel]     │
└──────────────────────────────────────────────────────────────────────┘
```

### Components

**File: `src/components/sessions/session-header.tsx`**

```typescript
interface SessionHeaderProps {
  session: SessionData;
  isStreaming: boolean;
  onTogglePanel: () => void;
  isPanelOpen: boolean;
}
```

**Title display logic:**
```typescript
const title = session.label
  ?? session.derivedTitle
  ?? session.displayName
  ?? generateFallbackTitle(session.key);

function generateFallbackTitle(key: string): string {
  // "agent:main:1771793471876" → "Main · Feb 22, 2:31 PM"
  const parts = key.split(":");
  const agentPart = parts[1] ?? "session";
  const timestamp = parts[2] ? Number(parts[2]) : null;
  const agentName = agentPart.charAt(0).toUpperCase() + agentPart.slice(1);
  const timeStr = timestamp
    ? new Date(timestamp).toLocaleString(undefined, {
        month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
      })
    : "";
  return timeStr ? `${agentName} · ${timeStr}` : agentName;
}
```

**Editable title:** Double-click the title to enter edit mode. Uses `contentEditable` or an inline input. On blur/Enter, calls `sessions.patch({ key, label: newTitle })`.

**Metadata badges (second row):**
- Model badge: `session.model ?? session.modelProvider ?? "auto"` — small pill, zinc-800 background.
- Thinking level: `session.thinkingLevel ?? "default"` — small pill, purple tint if non-default.
- Token usage: `session.totalTokens?.toLocaleString() ?? "—"` tokens — small text, zinc-500.
- Connection status: Green dot if gateway connected, red dot if offline.

**Panel toggle:** Icon button (PanelRight from Lucide) to show/hide the right-side panel. Panel state persisted in `localStorage`.

---

## Session Sidebar

### Current
`session-sidebar.tsx` — 155 lines. Search input, session list sorted by `updatedAt`.

### Issues
1. Title shows raw keys when metadata fields are undefined.
2. No visual distinction between active/streaming sessions.
3. No session grouping (today, yesterday, older).
4. Subtitle line shows `origin?.surface ?? channel ?? key.split(":")[1]` — often just "main".

### Target

```
┌─────────────────────────────┐
│  Sessions    [+ New Chat]   │
│  🔍 Search...               │
├─────────────────────────────┤
│  TODAY                      │
│  ┌─────────────────────┐    │
│  │ ◉ Code Review Fix   │ ← active (highlighted)
│  │   main · sonnet · 2m│    │
│  └─────────────────────┘    │
│  ┌─────────────────────┐    │
│  │   Deploy Pipeline   │    │
│  │   devops · opus · 1h│    │
│  └─────────────────────┘    │
│                             │
│  YESTERDAY                  │
│  ┌─────────────────────┐    │
│  │   DB Migration Plan │    │
│  │   main · sonnet · 1d│    │
│  └─────────────────────┘    │
└─────────────────────────────┘
```

### Changes

**Title fallback** — use same `generateFallbackTitle()` logic as header.

**Streaming indicator** — green pulsing dot next to session title if that session is actively streaming (requires the SSE broker to expose which sessions have active runs).

**Time grouping:**
```typescript
function groupByTime(sessions: SessionRow[]): Record<string, SessionRow[]> {
  const now = Date.now();
  const groups: Record<string, SessionRow[]> = {
    Today: [],
    Yesterday: [],
    "This Week": [],
    Older: [],
  };

  for (const s of sessions) {
    const age = now - (s.updatedAt ?? 0);
    if (age < 86_400_000) groups.Today.push(s);
    else if (age < 172_800_000) groups.Yesterday.push(s);
    else if (age < 604_800_000) groups["This Week"].push(s);
    else groups.Older.push(s);
  }

  return Object.fromEntries(
    Object.entries(groups).filter(([, list]) => list.length > 0)
  );
}
```

**Subtitle line:** `{agentId} · {model} · {relativeTime}` — extracted from session metadata.

**Active session highlight:** Stronger background (`bg-zinc-800` → `bg-zinc-800/80 ring-1 ring-zinc-700`) plus left accent border.

---

## Right Panel (Context / Config / Orchestration)

### Current
Fixed 320px, always visible. Three tabs.

### Changes

1. **Collapsible.** Toggle button in session header. Default: collapsed on screens < 1280px, expanded on wider screens.
2. **Resizable.** CSS `resize: horizontal` or a drag handle. Min 280px, max 480px.
3. **Context tab improvements:**
   - Show streaming status when agent is responding (not just tool execution).
   - Show token count accumulating in real-time during streaming.
   - When idle, show session summary: total messages, duration, agent capabilities.
4. **Config tab improvements:**
   - Show current model, thinking level, workflow, skills as editable fields.
   - Changes call `sessions.patch()`.
5. **Orchestration tab improvements:**
   - Timeline view of delegation chain (if session has `spawnedBy` / `spawnDepth`).
   - Link to parent/child sessions.

---

## Session Workspace Layout Update

### Current
```tsx
<div className="flex h-full w-full gap-0 overflow-hidden bg-zinc-950">
  <div className="flex flex-1 min-w-0 flex-col border-r border-zinc-800">
    {/* Header */}
    {/* Transcript */}
    {/* ControlsBar */}
  </div>
  <div className="w-80 shrink-0 flex flex-col bg-zinc-900/30">
    {/* Tabs + Panel Content */}
  </div>
</div>
```

### Target
```tsx
<SessionStreamProvider sessionKey={sessionKey}>
  <div className="flex h-full w-full gap-0 overflow-hidden bg-zinc-950">
    <div className="flex flex-1 min-w-0 flex-col">
      <SessionHeader
        session={session}
        isStreaming={stream.isStreaming}
        onTogglePanel={() => setPanel(!panel)}
        isPanelOpen={panel}
      />
      <div className="flex-1 min-h-0 relative">
        <MessageFeed
          messages={messages}
          streamingEvents={stream.streamingEvents}
          isStreaming={stream.isStreaming}
          isLoadingHistory={isLoadingHistory}
          isSending={isSending}
        />
      </div>
      <Composer
        sessionKey={sessionKey}
        currentModel={session.model}
        currentThinkingLevel={session.thinkingLevel}
      />
    </div>
    {panel && (
      <div className="w-80 shrink-0 flex flex-col bg-zinc-900/30 border-l border-zinc-800">
        <SessionPanel session={session} />
      </div>
    )}
  </div>
</SessionStreamProvider>
```

### Query Consolidation

Currently, `sessions/[key]/page.tsx` makes two queries: `sessions.list` (for metadata) and `sessions.history` (for messages). The list query fetches ALL sessions just to find one.

**Change:** Add a `sessions.get` tRPC procedure that wraps `sessions.preview({ keys: [sessionKey] })` to fetch metadata for a single session. This avoids loading the entire session list on every session detail page.

```typescript
// In sessions router:
get: publicProcedure
  .input(z.object({ key: z.string(), includeDerivedTitle: z.boolean().optional() }))
  .query(async ({ ctx, input }) => {
    const result = await ctx.gateway.sessionsPreview({
      keys: [input.key],
    });
    // Return first (and only) session, or null
    const sessions = (result as { sessions?: unknown[] })?.sessions;
    return sessions?.[0] ?? null;
  }),
```
