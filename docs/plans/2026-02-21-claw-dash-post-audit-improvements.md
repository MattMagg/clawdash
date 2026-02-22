# Claw Dash: Post-Audit Improvements (Expanded)

**Date**: 2026-02-21  
**Intent**: Identify high-impact, post-MVP improvement areas for the dashboard that improve maintainability, operator ergonomics, and long-term scalability.

## Scope Guardrails

- This document focuses on **improvements**, not line-item defect remediation.
- Existing audit-fix execution is tracked separately in `docs/plans/2026-02-21-claw-dash-audit-fixes.md`.
- These recommendations are grounded in current repository behavior and runtime checks, then translated into a staged roadmap.

---

## Evidence Snapshot (Current State)

> **Note**: Items marked ~~strikethrough~~ were addressed in the audit-fixes branch (merged 2026-02-21).

1. ~~**Global 5s polling is the default for all queries**~~ — Fixed: per-query `refetchInterval` replaces global default.
2. ~~**Response-shape coercion is repeated in UI components**~~ — Partially fixed: shared unwrap utilities (`src/lib/gateway/unwrap.ts`) used by pages and command palette. System tab components still have inline coercion.
3. ~~**Deep-link intent exists but is not a first-class route contract**~~ — Fixed: sessions, cron, and activity pages now read URL search params.
4. ~~**Capability and connectivity checks are fragmented**~~ — Fixed: shared `useGatewayHealth` hook used by all mutation consumers.
5. **Activity/event retention is memory-only** with fixed depth (`MAX_EVENTS = 1000`) and no persistence (`src/lib/collector/index.ts:24`, `src/lib/collector/index.ts:129-132`).
6. ~~**Config rendering currently uses HTML injection path**~~ — Fixed: replaced with `react-syntax-highlighter`.
7. ~~**Operational scripts quality signal is noisy**~~ — Fixed: start script uses `tsx server.ts`, lint clean.
8. **Topology graph uses hardcoded positions** — nodes can't be individually dragged, layout is cluttered with many agents/cron jobs.
9. **System tab is entirely read-only** — no ability to edit config, manage agents, or modify settings from the UI.
10. **Sidebar auto-collapses** — no pin/toggle to keep it expanded.

---

## Prioritized Improvement Roadmap

## P0: Session Workspace — Full Chat Command Center

### 0) Transform Session Window into Primary Operator Interface

**Why this is P0**
Claw Dash's core purpose is to be the command, observability, and control center for OpenClaw. The session window is the primary connection between the operator and the agent system. Currently it's a read-mostly transcript viewer with a basic text input — far from the full chat workspace UX that operators expect from tools like Claude.ai, Codex, or similar agent interfaces.

**Current state (what exists)**
- `SessionWorkspace` (`src/components/sessions/session-workspace.tsx`): Split layout — transcript on left, Config/Orchestration tabs on right
- `Transcript` (`src/components/sessions/transcript.tsx`): Simple message list with role labels, timestamps, and `normalizeContent` for polymorphic content
- `ControlsBar` (`src/components/sessions/controls-bar.tsx`): Single-line text input + Send/Abort buttons + Low/High Thinking controls
- `NewSessionDialog` (`src/components/sessions/new-session-dialog.tsx`): Modal with agent picker + message input
- Gateway capabilities: `chat.send`, `chat.abort`, `sessions.patch` (model, thinkingLevel, label), `chat.history`, `sessions.list`, `sessions.preview`

**Target state (what it should become)**
A full chat workspace inspired by Claude.ai and Codex interfaces, where the session window is the primary surface for interacting with agents. Key aspects:

#### A. Rich Message Composer
- **Multi-line input** with auto-resize (not single-line `<Input>`)
- **Model selector** inline in the composer (dropdown showing available models from `models.list`)
- **Thinking level toggle** inline (not separate buttons — integrated into the send bar like Claude.ai's mode selector)
- **Attachment support** via `+` button (files, context references) if gateway supports it
- **Keyboard shortcuts**: Enter to send, Shift+Enter for newline, Cmd+K for command shortcuts
- **Session title** editable inline via `sessions.patch` with label

#### B. Rich Message Rendering
- **Markdown rendering** for assistant messages (code blocks with syntax highlighting, lists, headers, links)
- **Tool use blocks**: Collapsible sections showing tool calls and results (the gateway returns these as content blocks)
- **Thinking blocks**: Expandable "thinking" sections when the model uses extended thinking
- **Streaming indicator**: Animated typing/thinking indicator when the agent is processing
- **Message actions**: Copy, retry, edit-and-resend for user messages
- **Timestamp + token count** per message (gateway provides this metadata)

#### C. Session Chrome
- **Session header**: Title (editable), agent name + emoji, model badge, session key, token usage summary
- **Status bar**: Connected/processing/idle state, current model, thinking level
- **Thread sidebar** (left panel, like Codex): List of recent sessions for this agent, with preview text and timestamps, allowing quick switching without going back to the sessions list page
- **Context panel** (right panel, existing): Keep Config/Orchestration tabs but enhance:
  - Config tab: Show live token usage, model info, session metadata
  - Orchestration tab: Show spawn tree, child sessions, related cron triggers

#### D. New Session Experience
- Replace the current modal dialog with an **inline new-session flow** within the workspace itself
- "Let's build" / "How can I help?" welcome state (like Codex's landing page)
- Agent selector as a prominent element in the welcome state
- Suggested actions / quick-start prompts based on agent capabilities
- Session auto-names from first message (via `sessions.patch` label)

#### E. Real-Time Updates
- **Subscribe to gateway events** for the active session (chat events, completion events)
- **Optimistic message rendering**: Show user message immediately, then reconcile with server response
- **Live transcript**: New messages appear without manual refresh (currently relies on polling)
- **Typing indicator**: Show when the agent is generating a response

**Gateway methods required**
- `chat.send` — send messages (exists)
- `chat.abort` — cancel generation (exists)
- `chat.history` — load transcript (exists)
- `sessions.patch` — update label, model, thinkingLevel (exists)
- `sessions.list` — sidebar session list (exists)
- `models.list` — populate model selector (exists)
- Gateway events: `chat` events for real-time transcript updates (event collector already captures these)

**Key architectural decisions needed**
1. **Markdown renderer**: Use `react-markdown` + `rehype-highlight` (already in React ecosystem, pairs with existing `react-syntax-highlighter`) vs. a custom renderer
2. **Real-time strategy**: Event-driven invalidation (from P1 item 2 below) vs. WebSocket subscription from client directly vs. polling with shorter interval for active session
3. **Message composer**: Build custom with textarea + auto-resize vs. adopt a rich editor component
4. **Content block rendering**: How to handle tool_use, tool_result, thinking blocks — collapsible cards vs inline vs separate panel

**Success criteria**
- Session window feels like a native chat interface, not a data viewer
- Operator can start a new session, send messages, see real-time responses, switch models, and adjust thinking level — all without leaving the session workspace
- Message content renders markdown, code blocks, and tool use blocks properly
- Session switching is fast (sidebar or keyboard shortcut) without full page navigation

**Dependency note**
This is a large feature that can be broken into phases:
1. **Phase A**: Rich composer + markdown rendering + inline model/thinking controls (highest visual impact, moderate effort)
2. **Phase B**: Thread sidebar + session switching + new session inline flow (moderate impact, moderate effort)
3. **Phase C**: Real-time streaming + tool use rendering + thinking blocks (high impact, requires event-driven architecture from P1.2)

---

## P1: Foundation (Do Next)

### 1) Introduce a Typed Gateway DTO Boundary

**Why now**  
Current UI performs repeated shape coercion. That increases drift risk and duplicates parsing logic across pages.

**Plan**  
- Add server-side adapters per domain (`agents`, `sessions`, `cron`, `system`) to normalize gateway responses once.
- Return stable DTOs from tRPC routers, then remove component-level `unknown` casts/fallback parsing.
- Validate adapter outputs with `zod` (already in stack) before returning to client.

**Success criteria**  
- Zero `as { jobs?: ... }` / `Array.isArray` data-shape fallback logic in app-level pages.
- Router contracts become canonical schema source for UI.

### 2) Replace Poll-Only Model with Event-Driven Invalidation

**Why now**  
Global 5s polling works but creates avoidable gateway load and stale UI windows.

**Plan**  
- Keep polling for `health` as a safety heartbeat.
- Add server event fan-out path that invalidates specific query keys by event type (sessions, cron, channels, activity).
- Gradually reduce high-cost polling endpoints once invalidation is stable.

**Success criteria**  
- Median time-to-visible-update for cron/session changes <1s in active view.
- Polling frequency reduced for non-critical queries without regression in perceived freshness.

### 3) Standardize Capability + Connectivity State

**Why now**  
Mutation gating logic is duplicated and partially inconsistent between session and cron controls.

**Plan**  
- Introduce a shared hook (or context utility) that exposes:
  - `connected`
  - `availableMethods`
  - `can("<method>")`
  - standardized disable reason strings
- Refactor mutation-capable components to consume that single source.

**Success criteria**  
- One capability source of truth used by all mutation controls.
- No mutation button is clickable when the backing method is unavailable.

### 4) Make Route State a First-Class Contract

**Why now**  
Navigation producers already emit query parameters, but destination pages do not consume them. This weakens operator workflows and sharability.

**Plan**  
- Define URL-state schemas for sessions/cron/activity filters.
- Parse `searchParams` on destination pages and hydrate local UI filter state.
- Persist key filters/sorts in URL (not just component state).

**Success criteria**  
- `?agent=...`, `?job=...`, and filter URLs open pre-filtered views.
- Copy/paste URL reproduces investigation context.

## P1.5: Quick Wins (Parallel with Foundation)

### 5) Sidebar Pin Toggle

**Why now**
The sidebar auto-collapses to icon-only (56px) on mouse-out and expands to 224px on hover. There is no way to keep it expanded, which is disorienting when frequently navigating between pages.

**Current state**: `src/components/layout/sidebar.tsx` — CSS-only `w-14 hover:w-56` with `group/sidebar` transitions. No state management.

**Plan**
- Add `localStorage`-persisted `pinned` state (`claw-dash-sidebar-pinned`)
- Conditional className: `pinned ? "w-56" : "w-14 hover:w-56"`
- When pinned, nav labels always visible (override `group-hover/sidebar` opacity)
- Pin/Unpin toggle button at bottom of nav using `Pin`/`PinOff` from lucide-react
- No layout.tsx changes needed — flex container adapts naturally

**Success criteria**
- Pin click → sidebar stays expanded on mouse-out
- Persists across page refresh
- Unpin → returns to hover-expand behavior

### 6) Topology Graph — Auto Layout + Node Dragging

**Why now**
Nodes are cluttered together with hardcoded positions (agents at Y=200 with 220px spacing, cron at Y=320 with 140px, channels at Y=40 with 180px). Nodes cannot be individually dragged — only the canvas pans. The container is a fixed 400px height.

**Current state**: `src/components/topology/system-graph.tsx` — manual X/Y calculation, `nodesDraggable` not set (defaults to false in @xyflow/react v12), fixed `h-[400px]` container.

**Plan**
- Install `@dagrejs/dagre` (lightweight directed graph layout, ~30KB, standard pairing with xyflow)
- Create `src/components/topology/use-dagre-layout.ts` — dagre layout function with per-type node dimensions (agent 160x90, channel 140x50, cron 140x40), configurable rankSep/nodeSep
- Refactor `system-graph.tsx`:
  - Replace hardcoded position math with dagre layout pass
  - Use `useNodesState`/`useEdgesState` from xyflow for interactive state
  - Enable `nodesDraggable` on `<ReactFlow>`
  - Add `onNodesChange`/`onEdgesChange` handlers
  - Replace fixed `h-[400px]` with responsive `min-h-[300px] h-[50vh] max-h-[600px]`
  - Add `fitViewOptions={{ padding: 0.2 }}` for better spacing

**Success criteria**
- Nodes auto-layout with proper spacing (no clustering)
- Individual nodes can be clicked and dragged to custom positions
- Container height responds to viewport size
- Graph re-layouts cleanly when data changes

### 7) System Tab Editing + Agent CRUD

**Why now**
All 6 system tabs (Config, Skills, Models, Channels, Approvals, Diagnostics) are read-only. Operators cannot edit gateway config, add/edit/delete agents, or manage settings from the dashboard. This forces operators to edit config files manually or use the CLI.

**Current state**:
- `src/app/system/page.tsx` — 6 read-only tabs
- `src/lib/gateway/client.ts` — missing write convenience methods
- Gateway supports: `agents.create`, `agents.update`, `agents.delete`, `agents.files.list/get/set`, `config.set` (per OpenClaw source at `~/openclaw/src/gateway/server-methods/agents.ts`)
- Agent config options from OpenClaw: name, workspace, emoji, avatar, model (provider/model format), skills, tools profiles, heartbeat, sub-agents, sandbox

**Plan**

**Step 1: Gateway client write methods** (`src/lib/gateway/client.ts`)
- Add: `agentsCreate()`, `agentsUpdate()`, `agentsDelete()`, `agentFilesList()`, `agentFilesGet()`, `agentFilesSet()`, `configSet()`

**Step 2: tRPC router mutations**
- `src/server/routers/agents.ts` — add `create`, `update`, `delete`, `fileGet`, `fileSet` procedures with Zod validation
- `src/server/routers/system.ts` — add `configUpdate` mutation

**Step 3: Install shadcn/ui form components**
- `npx shadcn@latest add select label textarea switch alert-dialog`

**Step 4: Config viewer edit mode** (`src/components/system/config-viewer.tsx`)
- Add Edit/Save/Cancel toggle
- Edit mode: monospace textarea with JSON content
- Save: parse + validate + call `system.configUpdate`
- Guard Edit button behind `hasMethod("config.set")`

**Step 5: Agents tab with CRUD**
- Create `src/components/system/agents-list.tsx` — agent cards with Edit/Delete buttons, "New Agent" button
- Create `src/components/system/agent-dialog.tsx` — create/edit dialog with streamlined fields: Name (required), Emoji, Workspace, Model
- Update `src/app/system/page.tsx` — add "Agents" as first tab
- All mutation buttons gated by `hasMethod()` checks
- Delete uses AlertDialog confirmation

**Success criteria**
- Agents tab lists all agents with create/edit/delete capability
- Config tab allows inline JSON editing when gateway supports `config.set`
- All mutation buttons disabled gracefully when gateway lacks the method

---

## P2: Operator Ergonomics (After Foundation)

### 8) Evolve Command Palette into Action Surface (was #5)

**Why now**  
Palette currently acts mostly as navigation. It should become a top-level operator workflow tool.

**Plan**  
- Add typed command groups: navigation, inspect, and run actions.
- Add mutation actions with method-capability checks and confirmation for destructive paths.
- Add recent/frequent actions list and keyboard-only completion flow.

**Success criteria**  
- Common operator tasks (open session, run cron, jump to failing jobs) complete without pointer usage.
- Palette action success/failure feedback is explicit.

### 9) Build Incident-Focused Alerting in Home + Activity

**Why now**  
`RecentAlerts` is placeholder-only and event severity logic remains in-memory and mostly feed-local.

**Plan**  
- Implement alert derivation rules (consecutive cron errors, gateway disconnect/reconnect flapping, repeated approval denials, etc.).
- Add alert cards with acknowledgment/snooze state (local first).
- Link each alert to pre-filtered activity/session/cron views.

**Success criteria**  
- Home page surfaces meaningful active alerts without requiring manual feed scanning.
- Alert click-through always lands on a scoped investigation view.

### 10) Improve Graph Scalability and Navigation

**Why now**  
Current topology layout uses static spacing and fixed viewport assumptions.

**Plan**  
- Introduce layout modes (cluster by agent / by channel / by error state).
- Add collapse/expand controls for noisy cron clusters.
- Provide side panel details on node select and keyboard focus support.

**Success criteria**  
- Graph remains usable with significantly larger node counts.
- Operator can navigate graph with keyboard and extract details without visual hunting.

## P3: Platform Maturity (Strategic)

### 11) Add Durable Event/History Storage

**Why now**  
Collector data is ephemeral and capped to a ring buffer; restarts lose incident history.

**Plan**  
- Add persistent append-only event log (SQLite-backed) with retention policy.
- Promote in-memory collector to hot cache, not source of truth.
- Add historical query endpoints for trend analytics and incident forensics.

**Success criteria**  
- Activity history survives process restarts.
- Trend views can query beyond in-memory window.

### 12) Multi-Gateway Profiles + Environment Switching

**Why now**  
Single endpoint assumptions constrain staging/production operations.

**Plan**  
- Define named gateway profiles (URL, token ref, labels).
- Add runtime profile switching in UI with safe reconnect semantics.
- Scope cache/queries per active profile.

**Success criteria**  
- Environment switch completes without app restart.
- Cross-environment data contamination is impossible by query key design.

### 13) Security and Deployment Hardening Path

**Why now**  
Today’s local-trusted assumptions are acceptable, but expansion requires tighter controls.

**Plan**  
- Add optional read-only mode and mutation kill-switch.
- Define auth/RBAC layer for team-network deployment mode.
- Remove brittle HTML-injection rendering paths where not necessary.

**Success criteria**  
- Operator can run read-only mode safely.
- Mutation access is role-scoped in non-local deployments.

---

## Delivery Strategy (Recommended Sequence)

0. **Quick Wins Sprint (P1.5)**: Sidebar pin (#5) + topology dagre layout (#6) + system editing foundation + agent CRUD (#7). These are self-contained, high-visibility improvements that can ship immediately.
1. **Session Workspace Sprint (P0)**: Phase A — rich composer, markdown rendering, inline controls. This is the highest-impact visual and functional upgrade.
2. **Foundation Sprint A**: DTO boundary + capability state standardization + event-driven invalidation baseline (enables P0 Phase C).
3. **Session Workspace Sprint (P0 cont.)**: Phases B & C — thread sidebar, real-time streaming, tool use rendering (depends on event-driven invalidation from Sprint 2).
4. **Foundation Sprint B**: Route-state contract (already partially done in audit fixes) + palette actions.
5. **Operator Sprint**: Alert workflows + graph interaction improvements.
6. **Platform Sprint**: Durable history + multi-gateway profiles + hardening controls.

---

## Validation Targets

- **Session as command center**: Operator can conduct full agent interactions (send, monitor, adjust) entirely within the session workspace.
- **Topology usability**: Graph auto-layouts cleanly; nodes are individually draggable; no cluttering.
- **System manageability**: Agents can be created/edited/deleted from the dashboard; config is editable inline.
- **Navigation stability**: Sidebar stays pinned when user wants it; persists across refresh.
- **Reliability**: No runtime shape-cast failures from gateway response drift.
- **Responsiveness**: Critical UI updates reflected in <1s for active views; session messages appear in real-time.
- **Operator throughput**: Fewer clicks/route hops for common incident workflows; session switching via sidebar without page navigation.
- **Maintainability**: Reduced duplicated parsing/gating logic and clearer ownership boundaries.
