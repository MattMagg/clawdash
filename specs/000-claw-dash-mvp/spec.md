# Feature Specification: Claw Dash MVP

**Feature Branch**: `001-claw-dash-mvp`
**Created**: 2026-02-21
**Status**: Draft
**Input**: Design document and reviewed implementation plan for a local web dashboard providing full visibility and orchestration control over an OpenClaw AI agent platform.

## Current State Summary

OpenClaw is a configuration-driven AI agent orchestration platform managing
5 agents, 22 cron jobs, 11 Slack channels, and a local WebSocket gateway.
The current operational surface is Slack-first — agents post results to
channels, cron output scatters across agent channels, and session
observability requires reading raw logs. There is no unified real-time
dashboard, no interactive session control, no historical trend data, and
no visual representation of cross-agent orchestration.

An existing OpenClaw native dashboard exists but is extremely buggy and
lacks the operator's core requirements: full session-level observability,
cross-agent orchestration visualization, and human-in-the-loop control.

The gateway exposes 91+ RPC methods and 19 event types over WebSocket
(protocol version 3), providing comprehensive programmatic access to all
system state. This is the data source for the dashboard.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Gateway Connectivity & System Health (Priority: P1)

As the operator, I need to see that the dashboard is connected to the
OpenClaw gateway and view basic system health (agents, uptime, connection
status) so I can trust the dashboard is showing live data before using
any other features.

**Why this priority**: Everything depends on a working gateway connection.
If the handshake fails, nothing else works. This story also validates that
the protocol implementation (handshake, auth, frame parsing) is correct —
the single highest-risk item identified by two independent reviews.

**Independent Test**: Start the dashboard, verify it connects to the
gateway, displays server version, uptime, agent count, method count,
and event count. Disconnect the gateway and verify the UI shows degraded
state. Reconnect and verify recovery.

**Acceptance Scenarios**:

1. **Given** the OpenClaw gateway is running, **When** the dashboard
   starts, **Then** it connects via WebSocket, completes the handshake
   with `mode: "backend"` and `role: "operator"`, and displays the
   gateway version and uptime within 5 seconds.

2. **Given** a connected dashboard, **When** the gateway restarts,
   **Then** the dashboard detects disconnection, shows "Reconnecting..."
   in the top bar, and automatically reconnects within 10 seconds.

3. **Given** the gateway is unreachable, **When** the dashboard starts,
   **Then** it shows "Offline" status and retries connection every 3
   seconds without crashing.

4. **Given** a connected dashboard, **When** the operator navigates to
   the System page, **Then** a diagnostics panel shows: connection
   status, available methods count, available events count, protocol
   version, and handshake details.

---

### User Story 2 — Agent & Session Overview (Priority: P1)

As the operator, I need to see all agents and their sessions in one place
so I can understand what the system is doing right now without checking
multiple Slack channels.

**Why this priority**: This is the core value proposition — unified
visibility. The operator currently has no single view of which agents are
active, what sessions are running, and how they relate to each other.

**Independent Test**: With the gateway connected, verify the home page
shows agent nodes in a topology graph, session counts per agent, and that
clicking an agent navigates to its session list. Verify the sessions page
shows all sessions across all agents with filtering by agent and status.

**Acceptance Scenarios**:

1. **Given** a connected dashboard with 5 agents configured, **When** the
   operator views the home page, **Then** all 5 agents appear as nodes in
   the topology graph with their names, emoji/avatar, and active session
   count.

2. **Given** a connected dashboard, **When** the operator navigates to
   the Sessions page, **Then** all sessions across all agents are listed
   with columns: Agent, Label, Status, Model, Tokens, Last Activity, and
   Origin.

3. **Given** the Sessions page is displayed, **When** the operator
   filters by a specific agent, **Then** only sessions belonging to that
   agent are shown.

4. **Given** a session with `spawnedBy` set (cross-agent orchestration),
   **When** the operator views the session list, **Then** the spawned
   session shows a link to its parent session and the parent agent.

---

### User Story 3 — Session Transcript & Workspace (Priority: P1)

As the operator, I need to drill into any session and read its transcript,
see its configuration, and view orchestration links so I have full
observability into what an agent is doing or has done.

**Why this priority**: This is the "granular aspects" the operator
specifically requested — seeing and potentially controlling the session
itself. Without transcript access, the dashboard is just a status board.

**Independent Test**: Click any session from the session list. Verify the
workspace shows the chat transcript, model/thinking config, token stats,
and any linked sessions via spawnedBy.

**Acceptance Scenarios**:

1. **Given** a session exists with chat history, **When** the operator
   clicks on it, **Then** the session workspace opens with the full
   transcript (via `chat.history`) showing user and assistant messages.

2. **Given** a session workspace is open, **When** the operator views the
   Config tab, **Then** the model, thinking level, and origin are displayed.

3. **Given** a session that was spawned by another session, **When** the
   operator views the Orchestration tab, **Then** the parent session is
   shown as a clickable link with its agent name and label.

4. **Given** a running session, **When** new messages arrive via gateway
   `chat` events, **Then** the transcript updates within one polling
   interval (5 seconds).

---

### User Story 4 — Cron Dashboard (Priority: P2)

As the operator, I need to see all cron jobs, their status, schedules,
recent run history, and failure details in one view so I can monitor
automated workflows without checking Slack channels.

**Why this priority**: Cron jobs are the automated backbone of OpenClaw.
9 jobs were recently found to be failing. The operator needs consolidated
visibility into job health, not scattered Slack messages.

**Independent Test**: Navigate to the Cron page. Verify all 22 cron jobs
appear with their current status, schedule, and last run result. Click a
job to see run history via `cron.runs`.

**Acceptance Scenarios**:

1. **Given** 22 cron jobs configured, **When** the operator views the
   Cron page, **Then** all jobs appear in a status grid with name, agent,
   schedule expression, last run status, duration, next run time, and
   consecutive error count.

2. **Given** a cron job with errors, **When** displayed in the grid,
   **Then** it is visually prominent (red badge or border) with the error
   message visible.

3. **Given** the operator clicks on a specific job, **When** the detail
   panel opens, **Then** the run history (from `cron.runs`) is displayed
   with timestamp, status, duration, and error for each run.

4. **Given** a cron job just completed, **When** the gateway emits a
   `cron` event, **Then** the status grid updates within one polling
   interval.

---

### User Story 5 — Cron Controls (Priority: P2)

As the operator, I need to enable/disable cron jobs and manually trigger
runs from the dashboard so I don't have to use the CLI or edit JSON.

**Why this priority**: Read-first MVP (User Story 4) proves the data is
correct. Controls add operational value but are secondary to visibility.

**Independent Test**: Toggle a cron job off via the UI, verify it shows
as disabled. Trigger a manual run and verify the gateway receives the
request.

**Acceptance Scenarios**:

1. **Given** an enabled cron job, **When** the operator clicks the
   toggle, **Then** `cron.update` is called with `enabled: false` and
   the UI reflects the disabled state.

2. **Given** a cron job, **When** the operator clicks "Run Now",
   **Then** `cron.run` is called with `mode: "force"` and the run
   appears in the history within one polling interval.

---

### User Story 6 — Session Controls (Priority: P3)

As the operator, I need to send messages into a session, abort a running
session, and change model/thinking level mid-session so I have
human-in-the-loop control over agent behavior.

**Why this priority**: Control features are the most powerful but also
the most risky. They depend on all read features being correct first.
`chat.send` must be verified against the gateway before exposing it.

**Independent Test**: Open a session workspace. Send a message via the
controls bar and verify it appears in the session. Abort a running
session and verify it stops.

**Acceptance Scenarios**:

1. **Given** a session workspace is open, **When** the operator types
   a message and clicks Send, **Then** `chat.send` is called and the
   message appears in the transcript.

2. **Given** a running session, **When** the operator clicks Abort,
   **Then** `chat.abort` is called and the session transitions to an
   aborted state.

3. **Given** a session workspace, **When** the operator changes the
   model via the config panel, **Then** `sessions.patch` is called
   with the new model.

4. **Given** `chat.send` is not in the gateway's method list, **When**
   the controls bar renders, **Then** the Send button is disabled with
   a tooltip explaining the method is unavailable.

---

### User Story 7 — Activity Stream (Priority: P3)

As the operator, I need a unified chronological feed of all system events
(cron results, alerts, session changes, approvals) so I can see what
happened across the system without checking multiple Slack channels.

**Why this priority**: Depends on event collection infrastructure. Lower
priority than direct entity views because entity views are more
immediately actionable.

**Independent Test**: Navigate to the Activity page. Verify events appear
from gateway event stream. Toggle "Show all" and verify routine events
appear. Filter by agent and verify filtering works.

**Acceptance Scenarios**:

1. **Given** gateway events are flowing, **When** the operator views the
   Activity page, **Then** significant events (cron completions, errors,
   session starts) appear in reverse chronological order.

2. **Given** the default filter, **When** the operator views the feed,
   **Then** routine events (tick, passing heartbeats) are hidden.

3. **Given** the operator clicks "Show all", **When** the feed refreshes,
   **Then** all events including routine ones appear.

4. **Given** the operator selects an agent filter, **When** the feed
   refreshes, **Then** only events from that agent are shown.

---

### User Story 8 — System Topology Graph (Priority: P2)

As the operator, I need an interactive visual graph showing agents,
channels, cron jobs, and their relationships so I can see the system
architecture at a glance and navigate by clicking nodes.

**Why this priority**: The topology graph is the "living, breathing"
visualization the operator specifically requested. It requires all the
read data (agents, sessions, cron, channels) to be flowing first.

**Independent Test**: View the home page. Verify agents appear as nodes,
cron jobs orbit their agents, channels connect to bound agents. Click an
agent node and verify it navigates to the agent detail or sessions view.

**Acceptance Scenarios**:

1. **Given** a connected dashboard, **When** the home page loads,
   **Then** an interactive React Flow graph renders with agent nodes,
   cron nodes grouped by agent, and channel nodes with edges.

2. **Given** an agent with 3 active sessions, **When** displayed,
   **Then** the agent node shows a "3" badge and pulses or animates
   to indicate activity.

3. **Given** a cron job in error state, **When** displayed, **Then**
   its node is colored red.

4. **Given** the operator clicks an agent node, **When** the click
   is registered, **Then** the operator navigates to the sessions
   page filtered to that agent.

---

### User Story 9 — System Settings & Diagnostics (Priority: P3)

As the operator, I need to view system configuration, installed skills,
available models, channel status, and exec approval allowlists so I have
full visibility into how the system is configured.

**Why this priority**: Read-only informational views. Lower priority
because the operator can access this via CLI if needed. But it
completes the "full command center" vision.

**Independent Test**: Navigate to the System page. Verify config JSON
displays (read-only), skills list populates, models list populates,
channels show status.

**Acceptance Scenarios**:

1. **Given** a connected dashboard, **When** the operator views the
   System page, **Then** the configuration (from `config.get`) is
   displayed as formatted JSON.

2. **Given** the System page, **When** the Skills tab is selected,
   **Then** installed skills are listed (from `skills.status`).

3. **Given** the System page, **When** the Models tab is selected,
   **Then** available models are listed (from `models.list`).

4. **Given** the System page, **When** the Channels tab is selected,
   **Then** channel status is shown (from `channels.status`).

---

### Edge Cases

- What happens when the gateway token is invalid? Dashboard MUST show
  a clear "Authentication failed" error, not a generic connection error.
- What happens when a gateway RPC method returns an error? The UI MUST
  show the error inline (not crash), and the page MUST remain navigable.
- What happens when the gateway has fewer methods than expected (e.g.,
  an older version)? Controls for missing methods MUST be disabled via
  `hasMethod()` checks.
- What happens when sessions.list returns thousands of sessions? The
  UI MUST paginate or virtualize the list, not freeze.
- What happens when the operator navigates to a session that no longer
  exists? The UI MUST show "Session not found" with a back link.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Dashboard MUST connect to the OpenClaw gateway via
  WebSocket using protocol version 3 with correct handshake framing.
- **FR-002**: Dashboard MUST display real-time system health (agents,
  sessions, cron, channels) sourced exclusively from gateway RPC.
- **FR-003**: Dashboard MUST render an interactive system topology
  graph using @xyflow/react.
- **FR-004**: Dashboard MUST list all sessions across all agents with
  filtering by agent, status, and origin type.
- **FR-005**: Dashboard MUST display session transcripts via
  `chat.history` with polling-based updates.
- **FR-006**: Dashboard MUST list all cron jobs with status, schedule,
  and run history.
- **FR-007**: Dashboard MUST support cron controls: toggle
  enable/disable and manual trigger.
- **FR-008**: Dashboard MUST support session controls: send message
  (`chat.send`), abort (`chat.abort`), patch config (`sessions.patch`).
- **FR-009**: Dashboard MUST display a unified activity stream of
  gateway events with smart default filtering.
- **FR-010**: Dashboard MUST display system configuration, skills,
  models, channels, and exec approvals in a read-only settings view.
- **FR-011**: Dashboard MUST auto-reconnect to the gateway on
  disconnection with exponential backoff.
- **FR-012**: Dashboard MUST gate all mutation controls behind
  `hasMethod()` capability checks.
- **FR-013**: Dashboard MUST use dot notation for all gateway method
  names (e.g., `agents.list`, never `agents:list`).
- **FR-014**: Dashboard MUST show degraded state when the gateway is
  unreachable (cached data, disabled controls, visible indicator).

### Key Entities

- **Agent**: id, name, workspace, emoji, model config, default flag.
  Has many sessions and cron jobs.
- **Session**: key, kind, label, agent, model, tokens, origin, spawnedBy,
  spawnDepth. Contains a chat transcript.
- **CronJob**: id, name, agentId, schedule, enabled, payload, delivery,
  state (lastRun, nextRun, errors).
- **CronRunLogEntry**: jobId, timestamp, status, duration, error,
  sessionKey.
- **GatewayEvent**: event name (dot notation), payload, sequence number.
  Types: tick, health, presence, cron, chat, agent, shutdown,
  exec.approval.requested, exec.approval.resolved, update.available.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Dashboard connects to the gateway and displays system
  health within 5 seconds of startup.
- **SC-002**: All 5 agents and their session counts are visible on the
  home page topology graph.
- **SC-003**: Session transcripts load within 2 seconds of clicking a
  session.
- **SC-004**: Cron job status grid reflects actual gateway state within
  one polling interval (5 seconds).
- **SC-005**: Gateway disconnection is visually indicated within 3
  seconds, reconnection occurs automatically.
- **SC-006**: Mutation controls are disabled when the corresponding
  gateway method is unavailable.
- **SC-007**: The operator can identify failing cron jobs within 10
  seconds of opening the cron dashboard (attention-first).
- **SC-008**: Cross-agent orchestration links (spawnedBy) are navigable
  with breadcrumbs from the session workspace.
