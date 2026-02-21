# Claw Dash — Comprehensive Spec Review Prompt

> **Purpose**: This document provides complete context for an agent to perform a thorough, critical review of the Claw Dash design and implementation plan. The reviewer should challenge assumptions, identify gaps, flag risks, and propose improvements.

---

## Your Role

You are a senior engineer and architect reviewing a spec and implementation plan for a web-based dashboard called **Claw Dash**. Your job is to:

1. Understand the full context (what OpenClaw is, why this dashboard exists, what was tried before)
2. Critically evaluate the design decisions, architecture, and tech stack
3. Identify gaps, risks, over-engineering, under-engineering, and missed requirements
4. Flag anything that could fail at runtime, scale poorly, or create maintenance burden
5. Assess whether the implementation plan is complete, ordered correctly, and realistic
6. Propose concrete improvements with justification

Be opinionated. Push back where warranted. The goal is shipping the best possible product, not validating decisions already made.

---

## Part 1: What is OpenClaw

OpenClaw is a **configuration-driven AI agent orchestration platform** that runs locally on macOS. It manages:

- **5 AI agents** (each with isolated workspaces, identity, and tool access):
  - `main` (Forge) — primary general-purpose agent, Claude Opus 4.6
  - `matt` — messaging agent via BlueBubbles (SMS/iMessage)
  - `hidden-industries` — business operations agent
  - `openclaw-ops` (Forge-OPS) — system orchestration agent
  - `marketopia` (Mktopia) — market operations agent (ClickUp, SharePoint, M365)

- **22 scheduled cron jobs** — Gmail workflows, system health checks, Slack digests, ClickUp standups, SharePoint sync monitoring, end-of-day summaries, and a cron watchdog

- **11 Slack channels** — organized by function (#claw-ops, #claw-alerts, #claw-status, #claw-cron, #agent-forge, etc.)

- **A local WebSocket gateway** on port 18789 with token-based auth, providing a full RPC API (95 methods, 19 event types, protocol version 3)

- **A memory system** via Mem0 cloud plugin (auto-recall/capture, hybrid search)

- **Execution approval system** — allowlist-based security for tool execution

OpenClaw is **not a traditional codebase** — it's mostly JSON configuration (`openclaw.json`, `cron/jobs.json`) with a Node.js CLI runtime. There is no build step for the core system. Agents run in isolated sessions, communicate via Slack and the gateway, and produce artifacts (drafts, reports, files).

### Key Files

| File | Purpose |
|------|---------|
| `~/.openclaw/openclaw.json` | Master config: agents, channels, plugins, auth, gateway, skills |
| `~/.openclaw/cron/jobs.json` | Scheduled automation jobs (cron expressions, agent payloads) |
| `~/.openclaw/.env` | Environment variables (secrets, API keys) |
| `~/.openclaw/agents/{agentId}/sessions/` | JSONL session transcripts per agent |
| `~/.openclaw/subagents/runs.json` | Sub-agent deployment records |
| `~/.openclaw/exec-approvals.json` | Execution approval allowlists |
| `~/.openclaw/skills-lock.json` | Installed skills inventory |
| `~/.openclaw/logs/config-audit.jsonl` | Configuration change audit log |

### The Operator

Single operator: Matt Maggio. He manages OpenClaw from his Mac. No other users. No team access. This is a personal productivity and business automation system.

---

## Part 2: Why This Dashboard Exists

### What Came Before (Slack-First Model)

The initial operational model was **Slack as the primary UI**. Agents post to channels, Matt issues `/claw` commands or @mentions, canvases hold system state. This was implemented over a multi-day sprint (spec `001-slack-improvements`) that:

- Configured 11 Slack channels with strict role separation
- Added `bestEffort` delivery to 13 cron jobs to prevent cascading failures
- Doubled timeouts for 8 slow jobs
- Cleared error state for 9 previously failing jobs
- Created a cron-digest job (daily summary to #claw-cron)
- Created a dashboard-refresh job (posts health to #claw-status)
- Created replacement Slack canvases (Agent Roster, Incident Playbook)
- Added resilience instructions to 9 failing cron job prompts
- Created a cron-watchdog job (monitors job health every 2 hours)

### What Slack Cannot Do

After completing the Slack integration, Matt identified these fundamental limitations:

1. **No unified real-time view** — monitoring requires scrolling through multiple channels
2. **No historical trends** — Slack doesn't aggregate job success rates, token usage, or session durations
3. **No interactive orchestration** — starting/monitoring cross-agent tasks requires typing commands
4. **No session-level observability** — can't watch an agent work in real-time, see its tool calls, inject messages
5. **No cross-agent visualization** — when Forge delegates to Marketopia, there's no way to see the orchestration flow
6. **No human-in-the-loop for sessions** — can't attach files, change models, or inject context mid-session
7. **Noise problem** — routine cron results and heartbeats flood channels, drowning important alerts

### The Vision

Matt described what he wants:

> "Full observability of the actual agent workflows and coordination in terms of seeing and controlling the session itself. When I start a new session, I want to see all the skills, plugins, workflows, MCPs, connections, etc. When the agent starts, I want to see that it deployed sub-agents, be able to click on the sub-agent session to see what it's doing, then go back to the main orchestrator agent session."

> "Think a giant interconnected and integrated system that's living and breathing — the user can see everything but only what should be focused on, not all the granular noise — it should be complex but visually great from a UI perspective."

### The Orchestration Model

Forge (main agent) is the conductor. Matt gives Forge a task. Forge plans, then launches sessions on other agents — not as sub-agents within Forge's session, but as **independent agent sessions** that Matt can separately view and interact with:

- Watch Forge plan and orchestrate
- See Forge launch a Marketopia session
- Click through to the Marketopia session and watch/interact
- Forge monitors and communicates with the orchestrated session via `chat:inject`

This is **cross-agent orchestration**, not sub-agent nesting. The gateway supports this via `agent:wake` (start a session on another agent) and `chat:inject` (send messages between sessions).

---

## Part 3: Design Decisions Made

### Hosting: Local Only

- Runs on localhost alongside OpenClaw
- Direct access to filesystem, gateway WebSocket, and CLI
- No cloud deployment, no auth layer, no remote access
- Rationale: single operator, OpenClaw itself requires the Mac to be running, Vercel would require a bridge to local data

### Architecture: Next.js Custom Server + SQLite

- **Single process**: one `npm run dev` starts Next.js + gateway client + history collector
- **Gateway-first**: all data comes from the OpenClaw gateway WebSocket RPC (not file reads or CLI shelling)
- **SQLite for history only**: gateway provides current state; SQLite stores time-series snapshots for trends
- **tRPC API layer**: type-safe server↔client communication with WebSocket subscriptions

### Tech Stack

| Layer | Choice |
|-------|--------|
| Framework | Next.js (latest, App Router) with custom server |
| API | tRPC v11 |
| Real-time | WebSocket (native, gateway speaks WS) |
| Database | SQLite via better-sqlite3 + Drizzle ORM |
| UI | shadcn/ui + Tailwind CSS |
| Graphs | @xyflow/react (React Flow) |
| Charts | Recharts or Tremor |
| State | Tanstack Query + tRPC |

### UI: 5 Views with Progressive Disclosure

1. **Home — System Topology**: Live spatial graph (React Flow) of agents, channels, cron jobs. Color-coded status, animated when active, click-to-drill.
2. **Sessions**: List + workspace view. Session workspace has live transcript, config panel, orchestration links, controls (inject, abort, model change).
3. **Cron Dashboard**: Status grid, timeline view, run history with trends.
4. **Activity Stream**: Unified chronological feed replacing Slack channel scrolling. Smart filtering hides noise.
5. **System Settings**: Config viewer/editor, exec approvals, skills, models, channels, memory.

Cross-cutting: Command palette (⌘K), browser notifications, SQLite history collector.

---

## Part 4: The Gateway Protocol

The OpenClaw gateway at `ws://127.0.0.1:18789` exposes a comprehensive RPC API:

### Connection Handshake

1. Client opens WebSocket connection
2. Client sends `ConnectParams` JSON with protocol version (3), client metadata, and auth token
3. Server responds with `HelloOk` containing: protocol version, server info (version, commit, connId), features (methods[], events[]), full system snapshot, and connection policy

### Frame Types

- `RequestFrame`: `{ type: "req", id, method, params }` — client → server RPC call
- `ResponseFrame`: `{ type: "res", id, ok, payload|error }` — server → client RPC response
- `EventFrame`: `{ type: "event", event, payload, seq?, stateVersion? }` — server → client push

### Key Method Groups (95 total)

| Group | Methods | Key For Dashboard |
|-------|---------|-------------------|
| Sessions | `sessions.list`, `.preview`, `.resolve`, `.patch`, `.reset`, `.delete`, `.compact`, `.usage` | Session list, usage tracking |
| Chat | `chat.history`, `.send`, `.inject`, `.abort` | Session viewer, human-in-the-loop |
| Agents | `agents.list`, `.create`, `.update`, `.delete`, `.files.list/get/set` | Agent roster, file browser |
| Cron | `cron.list`, `.status`, `.add`, `.update`, `.remove`, `.run`, `.runs` | Cron dashboard |
| Config | `config.get`, `.set`, `.apply`, `.patch`, `.schema` | Config editor |
| Logs | `logs.tail` | Log viewer |
| Models | `models.list` | Model catalog |
| Skills | `skills.status`, `.bins`, `.install`, `.update` | Skills management |
| Channels | `channels.status`, `.logout` | Channel status |
| Exec Approvals | `exec.approvals.get/set`, `exec.approval.request/resolve` | Approval management |
| System | `health`, `status`, `usage.status`, `usage.cost` | Health monitoring |
| Agent Execution | `agent` (start turn), `agent.wait`, `agent.identity.get` | Session orchestration |

### Key Events (19 total)

| Event | Purpose |
|-------|---------|
| `chat` | Streaming agent responses (delta/final/aborted/error) |
| `agent` | Agent execution events |
| `cron` | Cron job run completed (with status, duration, error) |
| `health` | System health state change |
| `presence` | Connected client updates |
| `tick` | Keep-alive heartbeat |
| `shutdown` | Gateway shutting down |
| `exec.approval.requested/resolved` | Approval workflow events |
| `update-available` | System update available |

### Key Data Model: Sessions

```typescript
SessionEntry {
  sessionId: string;
  updatedAt: number;
  spawnedBy?: string;        // Parent session key (for cross-agent orchestration)
  spawnDepth?: number;       // 0=main, 1=subagent, 2=sub-subagent
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  model?: string;
  modelProvider?: string;
  thinkingLevel?: string;
  label?: string;
  displayName?: string;
  channel?: string;
  origin?: SessionOrigin;    // Where this session came from
  // ... 40+ additional fields
}
```

Session transcripts are JSONL files with typed events: `session`, `model_change`, `thinking_level_change`, `message`.

---

## Part 5: The Design Document

[Full design document is at: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-design.md`]

Key architectural diagram:

```
┌─────────────────────────────────────────────────────┐
│                   claw-dash (Next.js)                │
│                                                      │
│  ┌──────────────┐    ┌─────────────────────────────┐│
│  │  React UI    │◄──►│  Next.js Custom Server      ││
│  │              │ WS │                              ││
│  │              │    │  ┌────────────────────────┐  ││
│  │              │    │  │ Gateway Client (WS)    │  ││
│  │              │    │  │ ws://127.0.0.1:18789   │──┼──► OpenClaw Gateway
│  │              │    │  └────────────────────────┘  ││
│  │              │    │  ┌────────────────────────┐  ││
│  │              │    │  │ History Collector       │  ││
│  │              │    │  │ (snapshots → SQLite)    │  ││
│  │              │    │  └────────────────────────┘  ││
│  │              │    │  ┌────────────────────────┐  ││
│  │              │    │  │ SQLite (embedded)       │  ││
│  │              │    │  │ Historical trends only  │  ││
│  └──────────────┘    │  └────────────────────────┘  ││
│                      └─────────────────────────────┘│
└─────────────────────────────────────────────────────┘
```

---

## Part 6: The Implementation Plan

[Full implementation plan is at: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-implementation.md`]

### Summary: 14 Tasks, 5 Phases

| Phase | Tasks | Scope |
|-------|-------|-------|
| 1: Scaffold | T1-T3 | Next.js project, gateway WebSocket client (full type-safe RPC), custom server |
| 2: Database & API | T4-T5 | SQLite schema (Drizzle), tRPC router (4 domain routers: system, agents, sessions, cron) |
| 3: UI Shell | T6 | shadcn/ui init, sidebar, topbar, tRPC client provider |
| 4: Core Views | T7-T11 | System topology (React Flow), sessions (workspace + orchestration), cron (grid + timeline + history), activity stream, system settings |
| 5: Cross-Cutting | T12-T14 | History collector (gateway events → SQLite), command palette (⌘K), polish |

### Key Implementation Details

**Gateway Client** (`src/lib/gateway/client.ts`):
- WebSocket client class with auto-reconnect
- Promise-based RPC request/response with timeout
- Event emitter for real-time gateway events
- Typed convenience methods for all major RPC calls
- Singleton instance shared by tRPC procedures

**tRPC Router** (`src/server/routers/`):
- 4 domain routers mapping to gateway RPC methods
- Zod validation on all inputs
- Gateway client injected via tRPC context

**SQLite Schema** (4 tables):
- `cron_runs` — historical cron job execution records
- `health_snapshots` — periodic system health snapshots
- `token_usage` — session token usage over time
- `activity_events` — unified activity stream storage

---

## Part 7: What to Review

### Architecture & Design

- Is the gateway-first approach correct? Should we also read files directly for anything?
- Is a single-process custom server the right choice vs separate backend?
- Is tRPC the right API layer, or would something simpler suffice for a local-only dashboard?
- Is SQLite sufficient, or should we consider something more capable for time-series?
- Is the SQLite schema well-designed for the query patterns needed?
- Are there race conditions or data consistency concerns with the gateway client?

### Gateway Protocol Usage

- Are we using the right RPC methods for each feature?
- Are there methods we're missing that would enable better features?
- Is the handshake/auth implementation correct?
- How should we handle gateway disconnections gracefully in the UI?
- Are we properly handling event state versions for cache invalidation?

### UI/UX Design

- Is the 5-view structure the right information architecture?
- Is React Flow appropriate for the system topology, or is it overkill?
- Is the session workspace split view practical for all screen sizes?
- Is the activity stream smart filtering well-defined enough to implement?
- Is the command palette (⌘K) worth the implementation cost at MVP?

### Implementation Plan

- Is the task ordering correct? Are there dependency issues?
- Is Phase 1-3 (infrastructure) too heavy before any visible UI?
- Are the code examples accurate for the current library versions?
- What's missing from the plan?
- What should be cut for MVP vs deferred to later iterations?
- Is the plan realistic in terms of complexity and scope?

### Risk Assessment

- What happens when the gateway is offline? (OpenClaw not running)
- What happens when the gateway restarts? (Connection drops)
- How do we handle the OpenClaw runtime overwriting files (known issue with cron/jobs.json)?
- What are the performance implications of polling vs event-driven for real-time?
- How much data will SQLite accumulate and when does it need pruning?
- Are there security concerns with the gateway token being in .env.local?

### Scope & YAGNI

- Is this the right scope for v1?
- What features should be cut to ship faster?
- What features are missing that are critical for the stated vision?
- Is the topology graph worth building for 5 agents, or is a simpler layout better?

---

## Reference Files

For the reviewer's access:

| Document | Path |
|----------|------|
| Design doc | `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-design.md` |
| Implementation plan | `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-implementation.md` |
| OpenClaw master config | `/Users/matthewmaggio/.openclaw/openclaw.json` |
| Cron jobs config | `/Users/matthewmaggio/.openclaw/cron/jobs.json` |
| Gateway protocol schemas | `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/*.ts` |
| Session types | `/Users/matthewmaggio/openclaw/src/config/sessions/types.ts` |
| Agent types | `/Users/matthewmaggio/openclaw/src/config/types.agents.ts` |
| Gateway server methods | `/Users/matthewmaggio/openclaw/src/gateway/server-methods/` |
| OpenClaw CLAUDE.md | `/Users/matthewmaggio/.openclaw/CLAUDE.md` |

---

## Deliverable

Produce a structured review covering:

1. **Architecture Assessment** — is the overall approach sound?
2. **Gap Analysis** — what's missing from the spec or plan?
3. **Risk Register** — prioritized list of risks with mitigations
4. **Scope Recommendations** — what to cut, what to add, what to defer
5. **Technical Corrections** — any code, protocol, or API usage errors
6. **Implementation Order** — any reordering or dependency fixes needed
7. **MVP Definition** — the minimum set of features for a useful first release
