# Implementation Plan: Claw Dash MVP

**Branch**: `001-claw-dash-mvp` | **Date**: 2026-02-21 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-claw-dash-mvp/spec.md`

## Summary

Build a local web dashboard (Claw Dash) for the OpenClaw AI agent orchestration
platform. The dashboard connects to the OpenClaw gateway via WebSocket (protocol
v3) as its sole data source and presents system topology, session transcripts,
cron management, and full command center capabilities through a progressive
disclosure UI. The architecture is a single Next.js custom server process with a
tRPC API layer bridging the server-side gateway client to a React frontend using
polling-based live updates.

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode), Node.js 20+
**Primary Dependencies**: Next.js (latest stable, App Router), tRPC v11, @xyflow/react, shadcn/ui + Tailwind CSS, Tanstack Query, Zod, ws
**Storage**: SQLite via better-sqlite3 + Drizzle ORM (deferred to Phase 5 — historical snapshots only)
**Testing**: Jest + @testing-library/react (component), live gateway integration tests
**Target Platform**: macOS (local development machine), localhost:3939
**Project Type**: web-app (single-process, local-only dashboard)
**Performance Goals**: 5s startup-to-connected, 2s transcript load, 5s polling interval
**Constraints**: Single operator, no auth beyond gateway token, no remote hosting, no CDN/telemetry, all assets bundled locally
**Scale/Scope**: 5 agents, 22 cron jobs, ~50-100 concurrent sessions, 91+ gateway RPC methods, 19 event types

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Pre-Phase 0 Evaluation

| # | Principle | Status | Evidence |
|---|-----------|--------|----------|
| I | Gateway-First Data Access | PASS | All data sourced from `ws://127.0.0.1:18789`. No file reads, no CLI shelling. SQLite stores only derived historical snapshots. |
| II | Progressive Disclosure | PASS | Three zoom levels: topology graph (L1) → entity detail pages (L2) → session workspace with transcript (L3). Breadcrumb navigation between levels. |
| III | Attention-First UI | PASS | Default views suppress routine noise (ticks, heartbeats). Errors are visually prominent (red badges, position priority). Activity stream defaults to hiding routine events with "Show all" toggle. Gateway disconnection immediately visible in top bar. |
| IV | Local-Only | PASS | Single process on localhost:3939. No remote hosting, no user auth, no CDN, no external API calls. Gateway token is the only credential. |
| V | Read-First MVP | PASS | Phase ordering: connectivity proof → read-only tRPC procedures → UI views → mutation controls (capability-gated). All P1 user stories are read-only. Mutations added in P2/P3 only after reads proven. |
| VI | Protocol Fidelity | PASS | Handshake uses RequestFrame with `method: "connect"`. Mode: `"backend"`. Role: `"operator"`. Dot notation throughout. `hasMethod()` gates all mutation controls. Missing methods (chat.inject, sessions.usage) removed from plan. Event names use dots (update.available). |

**Gate result: PASS** — No violations. Proceed to Phase 0.

## Project Structure

### Documentation (this feature)

```text
specs/001-claw-dash-mvp/
├── plan.md              # This file
├── research.md          # Phase 0 output — resolved unknowns
├── data-model.md        # Phase 1 output — entity definitions
├── quickstart.md        # Phase 1 output — dev setup instructions
├── contracts/           # Phase 1 output — tRPC router contracts
│   ├── system.ts
│   ├── agents.ts
│   ├── sessions.ts
│   └── cron.ts
└── tasks.md             # Phase 2 output (via /speckit.tasks)
```

### Source Code (repository root)

```text
claw-dash/
├── scripts/
│   └── gateway-probe.ts                  # Connectivity validation script
├── server.ts                              # Custom server (gateway + Next.js)
├── drizzle.config.ts                      # Drizzle ORM config (Phase 5)
├── src/
│   ├── app/                               # Next.js App Router pages
│   │   ├── layout.tsx                     # Root layout with providers
│   │   ├── page.tsx                       # Home — system topology graph
│   │   ├── sessions/
│   │   │   ├── page.tsx                   # Session list (all agents)
│   │   │   └── [key]/page.tsx             # Session workspace (transcript)
│   │   ├── cron/page.tsx                  # Cron dashboard (status grid)
│   │   ├── activity/page.tsx              # Activity stream (event feed)
│   │   ├── system/page.tsx                # Settings + gateway diagnostics
│   │   └── api/trpc/[trpc]/route.ts       # tRPC HTTP handler
│   ├── server/                            # tRPC server-side
│   │   ├── trpc.ts                        # tRPC init + context
│   │   └── routers/
│   │       ├── _app.ts                    # Root router
│   │       ├── system.ts                  # health, status, config, models, channels
│   │       ├── agents.ts                  # list, files, skills
│   │       ├── sessions.ts               # list, history, send, abort, patch, usage
│   │       └── cron.ts                    # list, runs, run, toggle
│   ├── lib/
│   │   ├── gateway/                       # OpenClaw gateway WebSocket client
│   │   │   ├── client.ts                  # GatewayClient class
│   │   │   ├── types.ts                   # Protocol v3 type definitions
│   │   │   ├── index.ts                   # Singleton + token resolution
│   │   │   └── __tests__/client.test.ts   # Integration tests
│   │   ├── db/                            # SQLite + Drizzle (Phase 5)
│   │   │   ├── schema.ts
│   │   │   └── index.ts
│   │   ├── trpc/                          # tRPC client setup
│   │   │   ├── client.ts                  # Vanilla client
│   │   │   └── react.tsx                  # React provider + hooks
│   │   └── collector/                     # Gateway event collector (Phase 5)
│   │       └── index.ts
│   └── components/
│       ├── layout/
│       │   ├── sidebar.tsx                # Navigation (Home, Sessions, Cron, Activity, System)
│       │   └── topbar.tsx                 # Logo + connection status indicator
│       ├── command-palette.tsx            # ⌘K search + quick actions
│       ├── topology/
│       │   ├── system-graph.tsx           # @xyflow/react graph container
│       │   ├── agent-node.tsx             # Agent node (name, emoji, session badge)
│       │   ├── cron-node.tsx              # Cron node (orbits agent, red=error)
│       │   └── channel-node.tsx           # Channel node (bound agent edges)
│       ├── home/
│       │   ├── health-cards.tsx           # Gateway, agents, cron summary
│       │   ├── active-sessions.tsx        # Running sessions list
│       │   └── recent-alerts.tsx          # Recent errors/warnings
│       ├── sessions/
│       │   ├── session-list.tsx           # Filterable table
│       │   ├── session-workspace.tsx      # Drill-in layout (transcript + context)
│       │   ├── transcript.tsx             # Chat transcript renderer
│       │   ├── config-panel.tsx           # Model, thinking, origin
│       │   ├── orchestration-panel.tsx    # spawnedBy links, cross-agent nav
│       │   └── controls-bar.tsx           # Send, abort, patch (capability-gated)
│       ├── cron/
│       │   ├── status-grid.tsx            # Job cards with health indicators
│       │   ├── timeline-view.tsx          # Daily schedule visualization
│       │   ├── run-history.tsx            # Run log table
│       │   └── job-controls.tsx           # Toggle + manual trigger
│       ├── activity/
│       │   ├── event-feed.tsx             # Chronological event list
│       │   ├── event-card.tsx             # Individual event rendering
│       │   └── filters.tsx               # Agent, type, severity filters
│       └── system/
│           ├── config-viewer.tsx          # JSON syntax highlighting
│           ├── exec-approvals.tsx         # Allowlists per agent
│           ├── skills-list.tsx            # Installed skills
│           ├── models-list.tsx            # Model catalog
│           ├── channels-status.tsx        # Channel health
│           └── gateway-diagnostics.tsx    # Connection details + capabilities
```

**Structure Decision**: Single Next.js project with custom server entry point.
Server-side code lives in `src/server/` and `src/lib/gateway/`. Client-side
code lives in `src/app/` (pages) and `src/components/` (UI). This matches the
standard Next.js App Router layout with server/client separation via tRPC.

## Complexity Tracking

> No constitution violations detected. Table intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
