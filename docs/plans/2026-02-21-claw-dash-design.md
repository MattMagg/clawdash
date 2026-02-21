# Claw Dash — Design Document

**Date**: 2026-02-21
**Status**: Approved
**Author**: Matt Maggio + Claude Code

## Problem

OpenClaw's Slack-first operational model provides decent async monitoring but lacks:
- Unified real-time visibility across agents, sessions, cron, and alerts
- Interactive control of agent orchestration without typing Slack commands
- Historical trends (job failure rates, token usage, session durations)
- Granular session-level observability with human-in-the-loop capability
- Cross-agent orchestration visualization

## Solution

A local-only web dashboard that connects to the OpenClaw gateway WebSocket (`ws://127.0.0.1:18789`) as its single data source, with SQLite for historical time-series data.

## Design Principles

1. **Attention-first** — what needs focus surfaces automatically. Healthy systems stay quiet.
2. **Progressive disclosure** — system topology → entity detail → session transcript. Three zoom levels.
3. **Everything connected** — click any element to see its relationships.
4. **Living, not static** — active sessions pulse, data streams in real-time, topology animates.

## Architecture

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

**Single process.** One `npm run dev` starts everything.

### Data Flow

1. Custom server connects to OpenClaw gateway via WebSocket on startup
2. Gateway provides full RPC API: sessions, agents, cron, config, chat, logs, skills, models, channels, exec-approvals
3. Real-time events (presence, health, ticks) stream via the same WebSocket
4. History collector snapshots state periodically to SQLite for trends
5. Frontend connects to custom server via tRPC (REST + WebSocket subscriptions)
6. Frontend receives real-time pushes for live updates

### Gateway RPC Methods Used

| Domain | Methods | Purpose |
|--------|---------|---------|
| Sessions | `sessions:list`, `sessions:preview`, `sessions:resolve`, `sessions:patch`, `sessions:reset`, `sessions:delete`, `sessions:compact`, `sessions:usage` | Full session lifecycle |
| Agents | `agents:list`, `agents:create`, `agents:update`, `agents:delete`, `agents:files:*` | Agent management |
| Cron | `cron:list`, `cron:status`, `cron:add`, `cron:update`, `cron:remove`, `cron:run`, `cron:runs` | Cron management + history |
| Chat | `chat:inject`, `chat:abort` | Human-in-the-loop, session control |
| Config | `config:get`, `config:set`, `config:apply`, `config:patch`, `config:schema` | Configuration management |
| Logs | `logs:tail` | Live log streaming |
| Models | `models:list` | Model catalog |
| Skills | `skills:*` | Skills management |
| Channels | `channels:*` | Channel status |
| Exec Approvals | `exec-approvals:*`, `exec-approval:request/resolve` | Security approval management |

### Key Data Models

**Session hierarchy** (cross-agent orchestration):
- `spawnedBy`: parent session key
- `spawnDepth`: 0=main, 1=subagent, 2=sub-subagent
- Cross-agent links via `agent:wake` and `chat:inject`
- Session origin tracks source (cron, interactive, orchestrated)

**Session transcript** (JSONL events):
- `session`: session metadata (version, id, cwd)
- `model_change`: provider/model switches
- `thinking_level_change`: thinking level updates
- `message`: user/assistant messages with content blocks

**Cron job state**: status, duration, consecutive errors, next run, delivery target

## Tech Stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| Framework | Next.js (App Router) | Familiar, great for dashboards |
| API layer | tRPC | Type-safe server↔client, WebSocket subscriptions |
| Real-time | WebSocket (native) | Gateway speaks WS natively |
| Database | SQLite (embedded) | Zero config, local, synchronous |
| ORM | Drizzle | Lightweight, type-safe, strong SQLite support |
| UI components | shadcn/ui + Tailwind | Best-in-class, fully customizable |
| Topology graph | React Flow (xyflow) | Interactive node graphs for agent orchestration |
| Charts | Recharts or Tremor | Time-series for historical data |
| State | Tanstack Query + tRPC | Server state with real-time invalidation |

*Note: Exact versions to be resolved at scaffold time by researching latest stable releases.*

## UI Design

### Layout

Narrow icon sidebar (collapsible) with five sections:
- Home (System Topology)
- Sessions
- Cron
- Activity Stream
- System (Settings)

Persistent top bar with: logo, search (command palette ⌘K), global health indicator.

### View 1: Home — System Topology

A live spatial graph of the entire system using React Flow.

**Nodes:**
- **Agents** (large circles): Color = status, pulse when active, badge = session count
- **Channels** (smaller, grouped): Connected to bound agent via edges
- **Cron cluster** (small dots orbiting agent): Color = last run status

**Edges:**
- Agent → Channel bindings
- Cross-agent orchestration (animated when active)
- Cron → Agent assignments

**Attention overlay:**
- Alerts badge on relevant nodes
- Pending approvals pulse
- Calm when healthy, activity draws the eye

**Top stats bar:**
- `5 agents | 3 active sessions | 22 cron jobs | 0 alerts`

### View 2: Sessions

**List view:** All sessions across all agents. Columns: Agent, Label, Status (running/idle/completed), Model, Tokens, Last activity, Origin (cron/interactive/orchestrated).

**Filters:** By agent, status, origin type.

**Session Workspace** (drill-in):

Split view:
- **Left: Live transcript** — messages stream in real-time. Tool calls, thinking indicators.
- **Right: Context panel** (tabbed):
  - **Config** — model, thinking level, skills, plugins, MCPs, tools
  - **Orchestration** — linked sessions across agents. Click to navigate.
  - **Artifacts** — files, outputs, canvases produced
  - **Stats** — token usage, duration, cost estimate

**Controls bar:**
- Inject message (human-in-the-loop)
- Attach file
- Abort session
- Change model/thinking level mid-session

**Cross-agent orchestration:**
- When Forge launches a Marketopia session, it appears as a linked card in the transcript
- Click "View session" to navigate to that agent's session
- Breadcrumb navigation: `Forge session → Marketopia session`
- Forge can monitor and communicate with the orchestrated session

### View 3: Cron Dashboard

**Sub-views:**
1. **Timeline** — visual schedule (Gantt-like) showing when each job fires. Color = last status.
2. **Status grid** — compact card per job: name, agent, schedule, last run, next run, errors.
3. **History** — run log with filtering. Trends from SQLite: success rate, duration over time.

**Controls per job:** Enable/disable, trigger manual run, edit prompt/schedule, view last output.

### View 4: Activity Stream

Unified chronological feed of all system activity. Replaces scrolling through Slack channels.

**Event types:** Cron results, alerts, session starts/completions, orchestration events, heartbeats, approvals, config changes, memory operations, deliveries.

**Smart filtering:**
- Default: hides noise (successful heartbeats, routine cron). Shows failures, orchestrations, alerts, approvals, state changes.
- Toggle: "Show all" for full firehose
- Filter by: agent, event type, severity

### View 5: System (Settings)

- **Config editor**: Live openclaw.json with syntax highlighting. Edit via `config:patch`.
- **Exec approvals**: Allowlists, pending requests, history
- **Skills**: Installed skills inventory
- **Models**: Available model catalog
- **Channels**: Channel status, login/logout
- **Memory**: Search, stats, scope management

### Cross-Cutting Features

**Command palette (⌘K):** Search sessions, agents, jobs, config. Quick actions: trigger jobs, wake agents, open sessions.

**Notifications:** Browser notifications for alerts and approvals (optional).

**SQLite history layer:**
- State snapshots every 5 minutes
- Cron run results archived for trends
- Session metadata stored for historical search
- Token usage tracked for cost visibility

## Hosting

Local only. Runs on the same machine as OpenClaw. One `npm run dev` (or `npm start` for production build).

No cloud deployment, no auth layer, no remote access. Can be added later via Tailscale if needed.

## Reference

- OpenClaw source: `/Users/matthewmaggio/openclaw/`
- Gateway protocol schemas: `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/*.ts`
- Session types: `/Users/matthewmaggio/openclaw/src/config/sessions/types.ts`
- Agent types: `/Users/matthewmaggio/openclaw/src/config/types.agents.ts`
- Runtime data: `/Users/matthewmaggio/.openclaw/`
