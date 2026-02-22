# 01 — Audit Findings

## Confirmed Issues

### 1. No Streaming — Batch-Only Rendering

**Severity:** Critical
**Location:** `transcript.tsx`, `sessions/[key]/page.tsx`

The gateway emits `chat` events with `state: "delta"` for streaming chunks and `state: "final"` for completed messages. The UI ignores deltas entirely. The data path is:

1. `sessions/[key]/page.tsx` calls `trpc.sessions.history.queryOptions()` — a standard React Query poll.
2. React Query uses a 5-second `staleTime` (set in `TRPCReactProvider`).
3. `sendMutation.onSuccess` triggers `queryClient.invalidateQueries` to refetch history.

**Result:** After the user sends a message, they see nothing until the full response completes and the next poll fires. For long-running agent tasks (tool calls, delegations), this can mean 30+ seconds of dead silence.

**Root cause:** The server receives gateway `chat` events via `gateway.on("event", ...)` in `server.ts`, but only feeds them into the `EventCollector` for the activity stream. No mechanism exists to push delta events to the client.

---

### 2. Broken Session Metadata Display

**Severity:** High
**Location:** `session-sidebar.tsx` line 101, `session-workspace.tsx` line 134-135

**Sidebar:** The title computation `s.label ?? s.derivedTitle ?? s.displayName ?? s.key` works correctly in code, but `label`, `derivedTitle`, and `displayName` are often `undefined` from the gateway. The fallback `s.key` renders raw keys like `agent:main:1771793471876`.

**Header:** The workspace header displays:
```tsx
<h2>{session.label ?? session.key}</h2>
<span className="font-mono">{session.key}</span>
```
When `label` is undefined, the h2 shows the raw key. The monospace key always shows below it — no conditional rendering.

**Root cause:** The gateway's `sessions.list` response only populates `derivedTitle` when `includeDerivedTitles: true` is passed (which it is in `[key]/page.tsx`, but the sidebar data comes from a different query instance). Additionally, new sessions created via `chat.send` don't have a title until the gateway auto-derives one after the first exchange.

---

### 3. Unhandled Payload Types → Red Error Boundaries

**Severity:** High
**Location:** `normalize-content.ts`, `transcript.tsx` EventRenderer `default` case

The `parseEvents()` function handles: `tool_use`, `tool_result`, text, `<think>` blocks, `tool_calls`, delegations, and approvals. Any object that doesn't match these patterns falls through to `type: "unknown"`, which renders as:

```tsx
<div className="bg-red-950/10 border border-red-900/30">
  <div className="text-red-400 font-semibold">Unrecognized Payload</div>
  <CodeBlock language="json" value={JSON.stringify(event.payload)} />
</div>
```

**Known unhandled types:**
- `thinking` blocks sent as `{ type: "thinking", thinking: "..." }` (Claude extended thinking format, distinct from `<think>` tags)
- `text` blocks sent as `{ type: "text", text: "..." }` within content arrays — these ARE handled, but only when the `text` key is present. If the block has `type: "text"` without a `text` key, it falls through.
- Status/progress events from tool execution
- `signature` blocks (`{ type: "signature", ... }`)

---

### 4. Tag Bleed — Internal Routing Tags in User Feed

**Severity:** Medium
**Location:** `normalize-content.ts` `parseTextWithThoughts()`

The text parsing function splits on `<think>...</think>` but does not strip other internal tags. The gateway prepends routing tags like `[[reply_to_current]]` or `[[agent:delegated_task]]` to message content for orchestration purposes. These render as visible text in the transcript.

**Fix required:** A tag-stripping pass before rendering text events. Pattern: `[[...]]` at the start of text content.

---

### 5. Composer Feature Gap Between Pre-Session and In-Session

**Severity:** High
**Location:** `controls-bar.tsx` vs `sessions/page.tsx`

**Pre-session form (`/sessions`)** offers:
- Agent selection dropdown
- Model override (sonnet-4.6, opus-4.6, haiku-4.5, gpt-5.2, gpt-5.3-codex)
- Workflow template (scaffold, pr-review, atomic-commit)
- Skill profile (web-tavily, mcp-local, all)
- File attachments with drag-and-drop
- 4-level thinking selector (Default, Low, Medium, High) — segmented control

**In-session composer (`/sessions/[key]`)** offers:
- Textarea
- "Basic" / "Deep Think" buttons (call `sessions.patch` — different mechanism than send-time params)
- Abort button
- Send button

**Missing from in-session:** Model override, workflow, skills, attachments, granular thinking levels, any visual indication of current model/thinking state.

---

### 6. Additional UX Gaps (Discovered via Code Review)

**No scroll-to-bottom button.** Auto-scroll fires on `messages.length` change (line 106-108 in `transcript.tsx`), but there's no button to re-engage auto-scroll after the user scrolls up.

**No streaming/loading indicator.** When `sendMutation.isPending`, the Send button says "Sending..." but nothing appears in the transcript until the full response arrives.

**No message timestamps by default.** Timestamps exist but are hidden with `opacity-0 group-hover:opacity-100` — invisible unless hovering.

**No copy/action buttons on messages.** No copy-to-clipboard, no message regeneration, no edit-and-resubmit.

**Markdown rendering is minimal.** `renderMessageContent()` only handles code blocks (triple-backtick). Inline code, bold, italic, links, lists, tables, and LaTeX are all rendered as plain text.

**No empty state for Context tab.** The `ActiveContextPanel` shows "No active background operations" with a wrench icon, but gives no guidance on what to expect.

**Right panel is always visible.** The 320px right panel (Context/Config/Orchestration) is hardcoded with no collapse/hide mechanism, reducing transcript width on smaller screens.

---

## Summary Matrix

| Issue | Severity | Category | Fix Complexity |
|-------|----------|----------|---------------|
| No streaming | Critical | Architecture | High — requires event subscription pipeline |
| Broken metadata | High | Data flow | Medium — query consolidation + title derivation |
| Unhandled payloads | High | Parsing | Low — extend `parseEvents()` |
| Tag bleed | Medium | Parsing | Low — regex strip before render |
| Composer gap | High | Component | Medium — port pre-session controls to in-session |
| Missing scroll button | Medium | UX | Low |
| No loading indicator | High | UX | Low-Medium |
| No message actions | Medium | UX | Medium |
| Minimal markdown | High | Rendering | Medium — integrate react-markdown |
| Non-collapsible panel | Medium | Layout | Low |
