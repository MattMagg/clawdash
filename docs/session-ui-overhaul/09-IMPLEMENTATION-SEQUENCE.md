# 09 — Implementation Sequence

## Phase Overview

```
Phase A: Foundation (streaming + state)     ██████████  ~2-3 days
Phase B: Message Feed overhaul              ██████████  ~2-3 days
Phase C: Composer upgrade                   ██████      ~1-2 days
Phase D: Session Chrome polish              ██████      ~1-2 days
Phase E: Integration + QA                   ████        ~1 day
                                            ─────────
                                            Total: ~7-10 days
```

---

## Phase A: Foundation — Streaming Pipeline + State Management

**Goal:** Messages appear in real-time. Optimistic rendering works. No UI changes yet.

### A1. ChatStreamBroker

**New file:** `src/lib/chat-stream-broker.ts`

Pub/sub broker for routing gateway chat events to SSE subscribers by session key. See spec in `03-ARCHITECTURE-STREAMING.md`.

**Test:** Manually verify by adding a `console.log` in the broker's `publish()` method, then sending a chat message via the gateway and confirming deltas arrive.

### A2. SSE Endpoint

**New file:** `src/app/api/sessions/[key]/stream/route.ts`

Next.js Route Handler that subscribes to the broker for a given session key and streams events as SSE.

**Wire broker in server.ts:** Add `gateway.on("event:chat", ...)` handler that calls `broker.publish()`.

**Test:** `curl -N http://localhost:3939/api/sessions/agent%3Amain%3A123/stream` — should see SSE messages when a chat event fires for that session.

### A3. useSessionStream Hook

**New file:** `src/hooks/use-session-stream.ts`

Client-side EventSource consumer. Parses SSE messages into a `StreamState` reducer.

**Test:** Add temporary `console.log(state)` in the hook, render it in the session workspace, send a message, verify deltas appear in console.

### A4. SessionStreamProvider

**New file:** `src/providers/session-stream-provider.tsx`

Context provider merging React Query history + optimistic messages + streaming state. See `04-ARCHITECTURE-STATE.md`.

**Integration point:** Wrap `SessionWorkspace` component with this provider in `sessions/[key]/page.tsx`.

**Test:** Verify that `useSessionStreamContext()` returns merged messages and streaming state works end-to-end.

### A5. sessions.get tRPC Procedure

**Edit:** `src/server/routers/sessions.ts`

Add a `get` procedure that fetches single-session metadata via `sessions.preview`. Replace the full `sessions.list` query in `sessions/[key]/page.tsx`.

---

## Phase B: Message Feed Overhaul

**Goal:** Rich markdown, proper thinking blocks, no red error boundaries, streaming messages visible.

### B1. Install Dependencies

```bash
npm install react-markdown remark-gfm rehype-highlight use-stick-to-bottom
```

### B2. TextBlock Component

**New file:** `src/components/sessions/blocks/text-block.tsx`

ReactMarkdown wrapper with remark-gfm, rehype-highlight, custom component overrides, and prose styling. Includes `[[...]]` tag stripping.

**Replaces:** The `renderMessageContent()` function in `transcript.tsx`.

### B3. Extend normalize-content.ts

**Edit:** `src/lib/normalize-content.ts`

Add handlers for:
- `{ type: "thinking", thinking: "..." }` → `"thought"` event
- `{ type: "text" }` without `text` key → `"text"` event using `content` field
- `{ type: "signature" }` → skip (don't render)
- `{ type: "status" }` / `{ type: "progress" }` → `"text"` event

### B4. ThinkingBlock Upgrade

**Edit:** `src/components/sessions/orchestration/deep-thought-block.tsx`

Replace with the collapsible chevron-based design from `06-COMPONENT-MESSAGE-FEED.md`. CSS-only expand animation using `grid-template-rows`.

### B5. UnknownBlock — Neutral Fallback

**Edit:** The `default` case in `EventRenderer` (currently in `transcript.tsx`, will move to `message-feed.tsx`).

Replace red error boundary with neutral collapsed JSON viewer. See `06-COMPONENT-MESSAGE-FEED.md`.

### B6. MessageFeed Component

**New file:** `src/components/sessions/message-feed.tsx`

Replaces `transcript.tsx`. Integrates:
- `use-stick-to-bottom` for scroll management
- `StreamingMessage` sub-component for active streaming
- `ScrollToBottomButton` floating button
- `MessageRow` wrapper with avatar + header + content
- All block components (TextBlock, ThinkingBlock, ToolExecutionCard, etc.)

### B7. ToolExecutionCard Animation

**Edit:** `src/components/sessions/orchestration/tool-execution-card.tsx`

Add CSS expand/collapse animation. Add result truncation (4 lines / 500 chars) with "Show more" toggle. Add status spinner for in-progress tools.

---

## Phase C: Composer Upgrade

**Goal:** Full parity with pre-session form. Model selector, thinking levels, attachments.

### C1. Composer Component

**New file:** `src/components/sessions/composer.tsx`

Full implementation per `05-COMPONENT-COMPOSER.md`. Uses `useSessionStreamContext()` for send/abort.

### C2. Remove controls-bar.tsx

**Delete:** `src/components/sessions/controls-bar.tsx`

Replace all imports with the new `Composer` component.

### C3. Model Selector Popover

**New file:** `src/components/sessions/composer/model-selector.tsx`

Compact Popover + Command (shadcn) for model selection. Shows current model as badge. Options from a hardcoded list matching the pre-session form, or from `trpc.system.models` if available.

### C4. Thinking Level Selector

Inline segmented control within the Composer action bar. Four states: Default, Low, Medium, High. Indigo accent for active state.

---

## Phase D: Session Chrome Polish

**Goal:** Human-readable titles, collapsible panel, streaming indicators.

### D1. Session Header

**New file:** `src/components/sessions/session-header.tsx`

Replaces the inline header in `session-workspace.tsx`. Includes:
- `generateFallbackTitle()` for raw keys
- Editable title (double-click → inline edit → `sessions.patch`)
- Metadata badges (model, thinking level, tokens)
- Panel toggle button
- Connection status dot

### D2. Session Sidebar Updates

**Edit:** `src/components/sessions/session-sidebar.tsx`

- Apply `generateFallbackTitle()` to sidebar items
- Add time grouping (Today, Yesterday, This Week, Older)
- Improve subtitle line: `{agentId} · {model} · {relativeTime}`
- Stronger active-session highlight

### D3. Collapsible Right Panel

**Edit:** `src/components/sessions/session-workspace.tsx`

- Add `isPanelOpen` state (default: true on ≥1280px, false otherwise)
- Persist to `localStorage`
- Animate panel width transition

### D4. Session Workspace Refactor

**Major edit:** `src/components/sessions/session-workspace.tsx`

Integrate all new components:
- Wrap with `SessionStreamProvider`
- Replace `Transcript` with `MessageFeed`
- Replace `ControlsBar` with `Composer`
- Replace inline header with `SessionHeader`
- Conditional right panel rendering

---

## Phase E: Integration & QA

### E1. End-to-End Flow Test

1. Navigate to `/sessions` → Create new session → Verify redirect to `/sessions/[key]`
2. Send a message → Verify optimistic user message appears instantly
3. Watch streaming response → Verify deltas render incrementally
4. Verify thinking blocks render as collapsible (not red errors)
5. Verify tool calls render with proper formatting
6. Verify `[[reply_to_current]]` tags are stripped from visible text
7. Verify scroll-to-bottom button appears when scrolled up
8. Verify model selector and thinking level work in-session
9. Verify file attachment flow
10. Verify abort button stops streaming
11. Verify sidebar shows human-readable titles
12. Verify panel collapse/expand works

### E2. Fallback Verification

1. Kill the gateway → Verify offline banner appears, composer disables
2. Reconnect gateway → Verify streaming resumes
3. Open session without SSE support → Verify polling fallback works
4. Send message to session that doesn't exist → Verify error state

### E3. Cleanup

- Remove `controls-bar.tsx` (replaced by `composer.tsx`)
- Remove `transcript.tsx` (replaced by `message-feed.tsx`)
- Update any imports referencing removed files
- Run `npm run lint` and fix all warnings
- Run `npm run build` and verify no build errors

---

## File Change Summary

### New Files (10)
```
src/lib/chat-stream-broker.ts
src/app/api/sessions/[key]/stream/route.ts
src/hooks/use-session-stream.ts
src/providers/session-stream-provider.tsx
src/components/sessions/message-feed.tsx
src/components/sessions/composer.tsx
src/components/sessions/composer/model-selector.tsx
src/components/sessions/session-header.tsx
src/components/sessions/blocks/text-block.tsx
src/components/sessions/blocks/unknown-block.tsx
```

### Edited Files (8)
```
server.ts                                          (wire broker)
src/server/routers/sessions.ts                     (add sessions.get)
src/lib/normalize-content.ts                       (handle new payload types)
src/components/sessions/session-workspace.tsx       (full refactor)
src/components/sessions/session-sidebar.tsx         (title + grouping)
src/components/sessions/orchestration/deep-thought-block.tsx   (redesign)
src/components/sessions/orchestration/tool-execution-card.tsx  (animation)
src/app/sessions/[key]/page.tsx                    (use provider + sessions.get)
```

### Deleted Files (2)
```
src/components/sessions/controls-bar.tsx           (replaced by composer.tsx)
src/components/sessions/transcript.tsx             (replaced by message-feed.tsx)
```

### New Dependencies (4)
```
react-markdown
remark-gfm
rehype-highlight
use-stick-to-bottom
```

---

## Risk Register

| Risk | Impact | Mitigation |
|------|--------|-----------|
| SSE endpoint not supported by Next.js dev server | Streaming breaks in dev | Test with custom server.ts (already used). Route Handlers support streaming in Next.js 16. |
| Gateway chat events don't include sessionKey | Broker can't route events | Verify ChatEvent type includes sessionKey. If not, extract from event context. |
| EventSource reconnection storms | Server overload | Broker auto-cleans dead subscribers. Heartbeat prevents premature disconnects. |
| react-markdown bundle size | Page weight increase | Lazy-load markdown renderer. Only import in message-feed, not globally. |
| Breaking existing UI during refactor | Users see broken state | Phase A changes nothing visible. Phase B-D can be feature-flagged with `NEXT_PUBLIC_NEW_SESSION_UI=1` env var. |
