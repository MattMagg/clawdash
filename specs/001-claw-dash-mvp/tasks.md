---
description: "Task list for Claw Dash MVP feature implementation"
---

# Tasks: Claw Dash MVP

**Input**: Design documents from `/specs/001-claw-dash-mvp/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Not explicitly requested in spec. Integration tests included only for the gateway client (critical path).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story. 9 user stories, 78 tasks across 12 phases.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single Next.js project**: `src/` at repository root
- Custom server entry: `server.ts`
- Gateway probe: `scripts/gateway-probe.ts`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, dependency installation, and base configuration.

- [x] T001 Initialize Next.js project with App Router, TypeScript, Tailwind, ESLint, and src directory at `/Users/matthewmaggio/claw-dash` using `npx create-next-app@latest`
- [x] T002 Install core dependencies: `@trpc/server @trpc/client @trpc/tanstack-react-query @tanstack/react-query zod ws @xyflow/react` and dev deps `@types/ws tsx`
- [x] T003 [P] Create `.env.local` with `OPENCLAW_GATEWAY_URL`, `OPENCLAW_GATEWAY_TOKEN`, and `CLAW_DASH_PORT=3939` per `specs/001-claw-dash-mvp/quickstart.md`
- [x] T004 [P] Create `.gitignore` entries for `.env.local`, `node_modules/`, `.next/`, `*.db` (SQLite files)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Gateway connectivity proof, WebSocket client, custom server, tRPC init, and UI shell. MUST be complete before ANY user story.

**CRITICAL**: No user story work can begin until this phase is complete.

### Gateway Connectivity

- [x] T005 Create gateway probe script at `scripts/gateway-probe.ts` — validates handshake (RequestFrame with method "connect"), auth, and basic RPC per `docs/plans/2026-02-21-claw-dash-implementation.md` Task 0
- [x] T006 Run probe script (`npx tsx scripts/gateway-probe.ts`) and verify: handshake OK with protocol 3, 91+ methods listed, `agents.list`/`sessions.list`/`cron.list` return OK

### Gateway WebSocket Client

- [x] T007 Create gateway protocol types at `src/lib/gateway/types.ts` — ConnectParams, HelloOkPayload, RequestFrame, ResponseFrame, EventFrame, domain types (AgentSummary, SessionRow, CronJob, etc.) per `specs/001-claw-dash-mvp/data-model.md` and implementation plan Task 2
- [x] T008 Create gateway WebSocket client class at `src/lib/gateway/client.ts` — connect/disconnect/reconnect with exponential backoff (1s → 2s → 4s → 8s → max 30s, per FR-011), handshake with correct mode ("backend") and role ("operator"), RPC request/response handling, `hasMethod()` capability check, convenience methods for all verified RPC calls per implementation plan Task 2. NOTE: Implementation plan code uses fixed 3s retry — must be updated to exponential backoff to match spec FR-011.
- [x] T009 Create gateway singleton and token resolution at `src/lib/gateway/index.ts` — `getGateway()` factory, robust .env token parser (handles quotes), re-export types per implementation plan Task 2
- [x] T010 [P] Create gateway client integration test at `src/lib/gateway/__tests__/client.test.ts` — tests handshake, agents.list RPC, and hasMethod() for verified/missing methods per implementation plan Task 2

### Custom Server

- [x] T011 Create custom Next.js server at `server.ts` — initializes gateway client on start, logs connection events, serves Next.js on port 3939 per implementation plan Task 3
- [x] T012 Update `package.json` scripts: `dev` (tsx server.ts), `build` (next build), `start` (node server.js), `probe` (tsx scripts/gateway-probe.ts)

### tRPC Infrastructure

- [x] T013 Create tRPC init and context at `src/server/trpc.ts` — `createTRPCContext()` returning `{ gateway }`, router and procedure exports per implementation plan Task 4
- [x] T014 Create tRPC API route handler at `src/app/api/trpc/[trpc]/route.ts` — fetchRequestHandler with GET/POST exports per implementation plan Task 4

### UI Shell

- [x] T015 Initialize shadcn/ui (`npx shadcn@latest init`) and add components: button, card, badge, tabs, tooltip, scroll-area, separator, input
- [x] T016 [P] Create tRPC vanilla client at `src/lib/trpc/client.ts` — httpBatchLink to `/api/trpc`
- [x] T017 [P] Create tRPC React provider at `src/lib/trpc/react.tsx` — QueryClientProvider + TRPCProvider with `refetchInterval: 5000` and `staleTime: 2000` per implementation plan Task 5
- [x] T018 [P] Create sidebar navigation at `src/components/layout/sidebar.tsx` — 5 nav items: Home, Sessions, Cron, Activity, System with icons and tooltips
- [x] T019 [P] Create topbar at `src/components/layout/topbar.tsx` — logo, connection status indicator (green/yellow/red dot with Connected/Reconnecting/Offline text)
- [x] T020 Create root layout at `src/app/layout.tsx` — wraps children with TRPCReactProvider, renders sidebar + topbar + content area

**Checkpoint**: Foundation ready — gateway connected, tRPC serving, UI shell rendering. User story implementation can now begin.

---

## Phase 3: User Story 1 — Gateway Connectivity & System Health (Priority: P1) MVP

**Goal**: Dashboard connects to gateway and displays system health (agents, uptime, connection status) so operator can trust the dashboard is showing live data.

**Independent Test**: Start the dashboard, verify it connects to the gateway, displays server version, uptime, agent count, method count, and event count. Disconnect the gateway and verify degraded state. Reconnect and verify recovery.

### Implementation for User Story 1

- [x] T021 [US1] Create system tRPC router at `src/server/routers/system.ts` — `health` query returning connection status, snapshot, server info, methods, events per `specs/001-claw-dash-mvp/contracts/system.ts`
- [x] T022 [US1] Create app router at `src/server/routers/_app.ts` — compose system router, export AppRouter type
- [x] T023 [US1] Create health summary cards at `src/components/home/health-cards.tsx` — gateway status, server version, uptime, agent count, method count, event count using `system.health` query with 5s polling
- [x] T024 [P] [US1] Create recent alerts component at `src/components/home/recent-alerts.tsx` — displays recent errors and warnings from system health snapshot (cron failures, gateway issues), attention-first styling (red/amber badges)
- [x] T025 [US1] Create home page at `src/app/page.tsx` — renders health cards + recent alerts components, placeholder for topology graph (US8) and active sessions (US2)
- [x] T026 [US1] Implement connection status logic in `src/components/layout/topbar.tsx` — poll `system.health`, show green dot (connected), yellow dot (reconnecting after disconnect), red dot (offline/unreachable)

**Checkpoint**: Dashboard connects to gateway and displays health. US1 acceptance scenarios 1-3 testable independently.

---

## Phase 4: User Story 2 — Agent & Session Overview (Priority: P1)

**Goal**: All agents and their sessions visible in one place so operator can understand system state without checking Slack.

**Independent Test**: Verify home page shows all 5 agents with session counts. Navigate to Sessions page and verify all sessions listed with filtering by agent and status.

### Implementation for User Story 2

- [x] T027 [P] [US2] Create agents tRPC router at `src/server/routers/agents.ts` — `list` query returning agents array per `specs/001-claw-dash-mvp/contracts/agents.ts`
- [x] T028 [P] [US2] Create sessions tRPC router at `src/server/routers/sessions.ts` — `list` query with filter params, `preview` query, `usage` computed query (client-side aggregation from sessions.list) per `specs/001-claw-dash-mvp/contracts/sessions.ts`
- [x] T029 [US2] Update app router in `src/server/routers/_app.ts` — add agents and sessions routers
- [x] T030 [US2] Create session list component at `src/components/sessions/session-list.tsx` — table with columns: Agent, Label, Status, Model, Tokens, Last Activity, Origin. Filterable by agent (dropdown) and status. Shows spawnedBy links for orchestrated sessions. MUST include pagination or virtualization for large lists (spec edge case: "sessions.list returns thousands of sessions").
- [x] T031 [US2] Create sessions page at `src/app/sessions/page.tsx` — renders session list with agent/status filter controls, uses `sessions.list` and `agents.list` queries
- [x] T032 [P] [US2] Create active sessions component at `src/components/home/active-sessions.tsx` — displays currently running sessions with agent, label, and duration sourced from `sessions.list` with `activeMinutes` filter
- [x] T033 [US2] Update home page in `src/app/page.tsx` and `src/components/home/health-cards.tsx` — add agent count card, active session count, and integrate active-sessions component into home layout

**Checkpoint**: All agents and sessions visible. Sessions filterable by agent. US2 acceptance scenarios 1-4 testable independently.

---

## Phase 5: User Story 3 — Session Transcript & Workspace (Priority: P1)

**Goal**: Drill into any session to read transcript, see config, and view orchestration links for full session observability.

**Independent Test**: Click any session from the list. Verify workspace shows chat transcript, model/thinking config, token stats, and linked sessions.

### Implementation for User Story 3

- [x] T034 [US3] Add `history` query to sessions tRPC router in `src/server/routers/sessions.ts` — calls `chat.history` with sessionKey and limit per `specs/001-claw-dash-mvp/contracts/sessions.ts`
- [x] T035 [P] [US3] Create transcript renderer at `src/components/sessions/transcript.tsx` — renders user/assistant messages from chat.history, auto-scrolls to bottom, displays message roles with visual distinction
- [x] T036 [P] [US3] Create config panel at `src/components/sessions/config-panel.tsx` — displays model, thinking level, origin info, token usage stats from session metadata
- [x] T037 [P] [US3] Create orchestration panel at `src/components/sessions/orchestration-panel.tsx` — shows parent session via spawnedBy as clickable link with agent name and label, shows spawn depth, breadcrumb navigation
- [x] T038 [US3] Create session workspace layout at `src/components/sessions/session-workspace.tsx` — split layout: transcript on left, tabbed context panel (Config, Orchestration, Stats) on right
- [x] T039 [US3] Create session workspace page at `src/app/sessions/[key]/page.tsx` — loads session by key, renders workspace component, polling-based transcript updates (5s refetchInterval)

**Checkpoint**: Session drill-in with live transcript, config, and orchestration links. US3 acceptance scenarios 1-4 testable independently.

---

## Phase 6: User Story 4 — Cron Dashboard (Priority: P2)

**Goal**: All cron jobs visible with status, schedules, run history, and failure details in one view.

**Independent Test**: Navigate to Cron page. Verify all 22 jobs appear with status, schedule, and last run result. Click a job to see run history.

### Implementation for User Story 4

- [x] T040 [US4] Create cron tRPC router at `src/server/routers/cron.ts` — `list` query (with includeDisabled option), `runs` query (by job ID with limit) per `specs/001-claw-dash-mvp/contracts/cron.ts`
- [x] T041 [US4] Update app router in `src/server/routers/_app.ts` — add cron router
- [x] T042 [US4] Create cron status grid at `src/components/cron/status-grid.tsx` — compact card per job: name, agent, schedule expression, last run status, duration, next run time, consecutive error count. Red badge/border for errored jobs (attention-first).
- [x] T043 [US4] Create cron run history panel at `src/components/cron/run-history.tsx` — expandable panel per job showing run log entries from `cron.runs`: timestamp, status, duration, error, session link
- [x] T044 [P] [US4] Create cron timeline view at `src/components/cron/timeline-view.tsx` — horizontal bars showing when each job fires throughout the day based on cron expressions
- [x] T045 [US4] Create cron page at `src/app/cron/page.tsx` — renders status grid + timeline view, click job to expand run history panel

**Checkpoint**: Cron visibility complete. Failing jobs identifiable within 10 seconds. US4 acceptance scenarios 1-4 testable independently.

---

## Phase 7: User Story 5 — Cron Controls (Priority: P2)

**Goal**: Enable/disable cron jobs and manually trigger runs from the dashboard.

**Independent Test**: Toggle a job off, verify it shows disabled. Click "Run Now", verify gateway receives the request.

### Implementation for User Story 5

- [x] T046 [US5] Add mutation procedures to cron tRPC router in `src/server/routers/cron.ts` — `run` mutation (id + mode), `toggle` mutation (id + enabled) per `specs/001-claw-dash-mvp/contracts/cron.ts`. Gate behind `hasMethod()` checks.
- [x] T047 [US5] Create cron job controls at `src/components/cron/job-controls.tsx` — enable/disable toggle calling `cron.toggle`, "Run Now" button calling `cron.run` with `mode: "force"`. Disable controls when gateway method unavailable via `hasMethod()` check from system.health.
- [x] T048 [US5] Integrate controls into cron status grid in `src/components/cron/status-grid.tsx` — add toggle and run button per job card

**Checkpoint**: Cron controls operational. US5 acceptance scenarios 1-2 testable independently.

---

## Phase 8: User Story 8 — System Topology Graph (Priority: P2)

**Goal**: Interactive visual graph showing agents, channels, cron jobs, and relationships. Click nodes to navigate.

**Independent Test**: View home page. Verify agents appear as nodes, cron jobs orbit agents, channels connect. Click agent to navigate to sessions.

### Implementation for User Story 8

- [x] T049 [P] [US8] Create agent node component at `src/components/topology/agent-node.tsx` — custom React Flow node: agent name, emoji, active session count badge, pulse animation for active agents, click navigates to `/sessions?agent={id}`
- [x] T050 [P] [US8] Create cron node component at `src/components/topology/cron-node.tsx` — small dot node grouped near parent agent, red color for error state, tooltip with job name and status
- [x] T051 [P] [US8] Create channel node component at `src/components/topology/channel-node.tsx` — channel name with edges to bound agents
- [x] T052 [US8] Create system graph container at `src/components/topology/system-graph.tsx` — @xyflow/react canvas, programmatic layout (agents in center ring, cron orbiting agents, channels on periphery), edges for agent-channel bindings and cross-agent orchestration
- [x] T053 [US8] Integrate topology graph into home page in `src/app/page.tsx` — replace placeholder with SystemGraph component, feed data from `agents.list`, `cron.list`, `sessions.list` queries

**Checkpoint**: Interactive topology graph on home page. US8 acceptance scenarios 1-4 testable independently.

---

## Phase 9: User Story 6 — Session Controls (Priority: P3)

**Goal**: Send messages, abort sessions, and change model/thinking level from the dashboard.

**Independent Test**: Open a session workspace. Send a message, verify it appears. Abort a running session, verify it stops.

### Implementation for User Story 6

- [x] T054 [US6] Add mutation procedures to sessions tRPC router in `src/server/routers/sessions.ts` — `send` mutation (chat.send), `abort` mutation (chat.abort), `patch` mutation (sessions.patch) per `specs/001-claw-dash-mvp/contracts/sessions.ts`. Gate behind `hasMethod()` checks.
- [x] T055 [US6] Create session controls bar at `src/components/sessions/controls-bar.tsx` — message input + Send button (calls sessions.send), Abort button (calls sessions.abort), model/thinking dropdown (calls sessions.patch). Disable individual controls when corresponding gateway method unavailable via `hasMethod()`. Show tooltip explaining unavailability.
- [x] T056 [US6] Integrate controls bar into session workspace in `src/components/sessions/session-workspace.tsx` — render controls bar below transcript panel

**Checkpoint**: Session mutation controls operational with capability gating. US6 acceptance scenarios 1-4 testable independently.

---

## Phase 10: User Story 7 — Activity Stream (Priority: P3)

**Goal**: Unified chronological feed of all system events with smart default filtering.

**Independent Test**: Navigate to Activity page. Verify events appear from gateway. Toggle "Show all", verify routine events appear. Filter by agent.

### Implementation for User Story 7

- [x] T057 [US7] Create in-memory event collector at `src/lib/collector/index.ts` — subscribes to gateway events, maintains bounded ring buffer (last 1000 events), classifies events by severity (error/warning/info), provides query interface with filtering. Note: events are ephemeral (lost on restart) until Phase 5 SQLite persistence.
- [x] T058 [US7] Wire event collector into custom server in `server.ts` — instantiate collector after gateway connects, subscribe to all gateway events
- [x] T059 [US7] Add activity query to system tRPC router in `src/server/routers/system.ts` — `activity` query returning events from collector with optional filters (agent, eventType, severity, showAll)
- [x] T060 [P] [US7] Create event card component at `src/components/activity/event-card.tsx` — renders individual event with icon by type, timestamp, agent badge, severity indicator, payload preview
- [x] T061 [P] [US7] Create activity filters at `src/components/activity/filters.tsx` — agent dropdown, event type dropdown, severity filter, "Show all" toggle
- [x] T062 [US7] Create event feed at `src/components/activity/event-feed.tsx` — reverse chronological list of event cards, polling-based updates. Smart default filter: hide `tick`, `health` (passing), `presence` (routine connects). Show by default: `cron` (all), `chat` (final/error/aborted), `shutdown`, `exec.approval.requested`, `exec.approval.resolved`, `update.available`, `agent` (errors).
- [x] T063 [US7] Create activity page at `src/app/activity/page.tsx` — renders filters + event feed

**Checkpoint**: Activity stream with smart filtering. US7 acceptance scenarios 1-4 testable independently.

---

## Phase 11: User Story 9 — System Settings & Diagnostics (Priority: P3)

**Goal**: View system config, skills, models, channels, exec approvals, and gateway diagnostics.

**Independent Test**: Navigate to System page. Verify config JSON displays, skills populate, models populate, channels show status.

### Implementation for User Story 9

- [x] T064 [US9] Add remaining queries to system tRPC router in `src/server/routers/system.ts` — `config` (config.get), `channels` (channels.status), `models` (models.list), `logs` (logs.tail), `execApprovals` (exec.approvals.get) per `specs/001-claw-dash-mvp/contracts/system.ts`
- [x] T065 [US9] Add skills query to agents tRPC router in `src/server/routers/agents.ts` — `skills` (skills.status) per `specs/001-claw-dash-mvp/contracts/agents.ts`
- [x] T066 [P] [US9] Create config viewer at `src/components/system/config-viewer.tsx` — read-only formatted JSON with syntax highlighting from `system.config` query
- [x] T067 [P] [US9] Create skills list at `src/components/system/skills-list.tsx` — installed skills with source and hash from `agents.skills` query
- [x] T068 [P] [US9] Create models list at `src/components/system/models-list.tsx` — available model catalog from `system.models` query
- [x] T069 [P] [US9] Create channels status at `src/components/system/channels-status.tsx` — channel health indicators from `system.channels` query
- [x] T070 [P] [US9] Create exec approvals panel at `src/components/system/exec-approvals.tsx` — per-agent allowlists from `system.execApprovals` query
- [x] T071 [US9] Create gateway diagnostics panel at `src/components/system/gateway-diagnostics.tsx` — connection status, handshake details, uptime, available methods/events count and list, capability snapshot from hello payload (this was specifically added per review recommendations)
- [x] T072 [US9] Create system page at `src/app/system/page.tsx` — tabbed layout: Config, Skills, Models, Channels, Approvals, Diagnostics

**Checkpoint**: Full system visibility. US9 acceptance scenarios 1-4 testable independently.

---

## Phase 12: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories.

- [x] T073 [P] Create command palette at `src/components/command-palette.tsx` — K trigger, search agents/sessions/cron jobs, quick actions (Run job, Open session), navigation using shadcn Command component (`npx shadcn@latest add command`)
- [x] T074 [P] Add loading states and error boundaries to all page components — skeleton loaders during data fetch, error fallback UI for RPC failures per spec edge case "RPC method returns error"
- [x] T075 [P] Implement degraded mode across all views — when gateway disconnected: show last-known cached data (dimmed), disable all mutation controls, show persistent "Offline" banner per FR-014
- [x] T076 [P] Handle edge cases: invalid gateway token (show "Authentication failed" not generic error), session not found (show "Session not found" with back link) per spec edge cases
- [x] T077 Add dark mode support via shadcn/ui theme provider in `src/app/layout.tsx`
- [x] T078 Run full end-to-end verification against live gateway — test all RPC calls, connection recovery, and degraded state per `specs/001-claw-dash-mvp/quickstart.md` verify steps including SC-001 (5s startup), SC-003 (2s transcript), SC-005 (3s disconnect detection)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - US1 (Phase 3): First — establishes system health baseline
  - US2 (Phase 4): After US1 — needs app router from US1
  - US3 (Phase 5): After US2 — needs sessions router from US2
  - US4 (Phase 6): After US1 — independent of US2/US3
  - US5 (Phase 7): After US4 — adds mutations to cron reads
  - US8 (Phase 8): After US2 — needs agent/session data
  - US6 (Phase 9): After US3 — adds mutations to session workspace
  - US7 (Phase 10): After US1 — independent (uses event collector)
  - US9 (Phase 11): After US1 — independent (read-only views)
- **Polish (Phase 12)**: Depends on all desired user stories being complete

### User Story Dependencies

```
Phase 2 (Foundational)
  ├── US1 (Phase 3) ──── Gateway health baseline
  │   ├── US2 (Phase 4) ──── Agent & session data
  │   │   ├── US3 (Phase 5) ──── Session transcript
  │   │   │   └── US6 (Phase 9) ──── Session controls
  │   │   └── US8 (Phase 8) ──── Topology graph
  │   ├── US4 (Phase 6) ──── Cron reads
  │   │   └── US5 (Phase 7) ──── Cron controls
  │   ├── US7 (Phase 10) ── Activity stream
  │   └── US9 (Phase 11) ── System settings
  └── Polish (Phase 12)
```

### Within Each User Story

- tRPC router procedures before UI components
- App router updates before pages
- Container components before page assembly
- Core implementation before integration

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel
- Within Foundational: T007/T010 parallel, T016/T017/T018/T019 parallel
- US1: T024 parallel with T023 (different components)
- US2: T027/T028 parallel (different router files), T032 parallel with T030
- US3: T035/T036/T037 parallel (different components)
- US4: T044 parallel with T042/T043 (different component)
- US8: T049/T050/T051 parallel (different node components)
- US7: T060/T061 parallel (different components)
- US9: T066/T067/T068/T069/T070 parallel (all different components)
- Polish: T073/T074/T075/T076 parallel (independent concerns)

---

## Parallel Example: User Story 3

```bash
# Launch parallel component creation (T035, T036, T037):
Task: "Create transcript renderer at src/components/sessions/transcript.tsx"
Task: "Create config panel at src/components/sessions/config-panel.tsx"
Task: "Create orchestration panel at src/components/sessions/orchestration-panel.tsx"

# Then sequential assembly (T038, T039):
Task: "Create session workspace layout at src/components/sessions/session-workspace.tsx"
Task: "Create session workspace page at src/app/sessions/[key]/page.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1 (Gateway Connectivity & System Health)
4. **STOP and VALIDATE**: Dashboard connects, shows health data, handles disconnect
5. Deploy/demo if ready

### Incremental Delivery

1. Setup + Foundational → Foundation ready
2. Add US1 → Gateway health confirmed → **MVP!**
3. Add US2 → Agent & session visibility
4. Add US3 → Session drill-in with transcripts → **Core observability complete**
5. Add US4 → Cron visibility
6. Add US5 → Cron controls → **Cron management complete**
7. Add US8 → Topology graph → **Visual overview complete**
8. Add US6 → Session controls → **Human-in-the-loop enabled**
9. Add US7 → Activity stream
10. Add US9 → System settings → **Full command center**
11. Polish → Error handling, dark mode, command palette

### Key Decision Points

After US3 completion: The dashboard has core value (observability). Validate with live usage before building P2/P3 features.

After US5 completion: All read + write features for cron are complete. Validate cron management workflow before adding session controls.

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently completable and testable after its dependencies
- Constitution principle VI (Protocol Fidelity) applies to every task touching gateway interactions — all methods dot notation, all mutations capability-gated via `hasMethod()`
- Commit after each task or logical group with `feat:` prefix
- Reference `docs/plans/2026-02-21-claw-dash-implementation.md` for detailed code examples in foundational tasks
