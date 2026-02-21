<!--
Sync Impact Report
==================
Version change: N/A → 1.0.0 (initial ratification)
Modified principles: N/A (first version)
Added sections:
  - Core Principles (6 principles)
  - Operational Constraints
  - Development Workflow
  - Governance
Removed sections: N/A
Templates requiring updates:
  - .specify/templates/plan-template.md — no update needed
    (Constitution Check section dynamically references this file)
  - .specify/templates/spec-template.md — no update needed
    (generic structure, compatible with all constitutions)
  - .specify/templates/tasks-template.md — no update needed
    (user-story-driven phasing, no constitution-specific references)
  - .specify/templates/checklist-template.md — no update needed
  - .specify/templates/agent-file-template.md — no update needed
Follow-up TODOs: None
-->

# Claw Dash Constitution

## Core Principles

### I. Gateway-First Data Access

All dashboard data MUST flow through the OpenClaw gateway WebSocket API
(`ws://127.0.0.1:18789`). The dashboard MUST NOT read files from the
OpenClaw state directory, shell out to the `openclaw` CLI, or access any
data source other than the gateway connection and its own SQLite database.

- The gateway is the single source of truth for live system state.
- SQLite stores only historical snapshots derived from gateway events —
  never authoritative state.
- If the gateway is unavailable, the dashboard MUST enter a degraded
  mode showing cached data rather than attempting alternative data paths.
- RPC methods MUST be called via properly formed `RequestFrame` messages
  with `type: "req"` and a unique `id`.

**Rationale**: The gateway abstracts away runtime internals (file
formats, process state, config parsing). Depending on it exclusively
avoids race conditions with the OpenClaw runtime and ensures the
dashboard works correctly across OpenClaw upgrades without coupling to
internal file layouts.

### II. Progressive Disclosure

The UI MUST present information in three zoom levels: system topology
first, entity detail on click, session transcript on drill-in. Each
level reveals more detail without overwhelming the operator.

- **Level 1 — Topology**: Agents, channels, cron jobs, and their
  relationships as an interactive graph. Health summary cards at the top.
- **Level 2 — Entity Detail**: Click any node to see its sessions, cron
  history, config, or status. Presented in a detail panel or dedicated
  page.
- **Level 3 — Session Workspace**: Drill into a session to see the live
  transcript, orchestration links, model config, and token usage.
- Navigation between levels MUST preserve context (breadcrumbs, back
  navigation, linked entities).

**Rationale**: A single-operator dashboard covering 5 agents, 22+ cron
jobs, and dozens of sessions becomes unusable without hierarchy. Each
zoom level answers a different question: "Is the system healthy?",
"What is this entity doing?", "What happened in this conversation?".

### III. Attention-First UI

Healthy systems MUST stay quiet. Failures, alerts, and anomalies MUST
surface automatically without the operator searching for them.

- Default views MUST suppress routine noise (passing health checks,
  successful heartbeats, idle agents).
- Errors, consecutive failures, and degraded states MUST be visually
  prominent (color, position, badges, or animation).
- The activity stream MUST default to filtering out routine events,
  with a "show all" toggle for the full firehose.
- Gateway disconnection MUST be immediately visible in the top bar
  with connection state (connected, reconnecting, offline).

**Rationale**: An operator monitoring an always-on AI orchestration
platform will lose trust if every view is flooded with noise. The
dashboard earns attention by only demanding it when something matters.

### IV. Local-Only

The dashboard MUST run locally as a single process. No remote hosting,
no multi-tenancy, no external runtime dependencies beyond the OpenClaw
gateway.

- No user authentication system — the gateway token is the only
  credential.
- No CDN, no external API calls, no telemetry, no analytics.
- All static assets MUST be bundled and served locally.
- The default port is `3939` on `localhost`.
- The dashboard assumes exactly one operator. No roles, no permissions,
  no session management beyond the gateway connection.

**Rationale**: The dashboard is a developer tool for a single operator
running OpenClaw on their machine. Remote hosting adds complexity
(auth, TLS, deployment) that delivers zero value for this use case.
Local-only keeps the architecture minimal and the attack surface small.

### V. Read-First MVP

Observation MUST ship before control. Every feature category MUST be
implemented read-only first, with mutations added only after the read
layer is proven correct.

- Phase ordering: read-only views → verified read data → mutation
  controls.
- Read procedures (`query`) MUST work before write procedures
  (`mutation`) are implemented for the same domain.
- The initial MVP MUST be fully functional with zero mutation
  capabilities — pure observation and navigation.
- Control features (inject message, abort session, toggle cron,
  manual trigger) MUST be gated behind capability checks (`hasMethod`)
  and disabled in the UI when the method is unavailable.

**Rationale**: A read-only dashboard that shows accurate data is
immediately useful. A dashboard that shows incorrect data and also
allows mutations is dangerous. Proving the read layer first validates
the gateway protocol integration before any write risk is introduced.

### VI. Protocol Fidelity

All gateway interactions MUST match the verified runtime protocol
exactly. Method names MUST use dot notation. Client metadata MUST use
valid enums. Frame types MUST follow the documented contract.

- Method names: dot notation only (e.g., `agents.list`, `cron.run`).
  Colon-style (`agents:list`) MUST NOT be used anywhere.
- Client mode: MUST be one of `webchat`, `cli`, `ui`, `backend`,
  `node`, `probe`, `test`. No custom modes.
- Client role: MUST be `operator` or `node`. No other roles exist.
- Handshake: MUST send a `RequestFrame` with `method: "connect"` and
  `ConnectParams` as `params`. Raw `ConnectParams` on the wire is
  rejected.
- Hello response: MUST be parsed from `ResponseFrame.payload`, not as
  a standalone frame.
- Methods MUST NOT be assumed to exist. The `hello-ok` payload includes
  `features.methods` — the dashboard MUST check this list before
  calling any method.
- Event names use dot notation (e.g., `update.available`, not
  `update-available`).

**Rationale**: The gateway enforces strict schema validation. A single
wrong enum, separator, or frame type causes immediate disconnection or
RPC failure. Two independent code reviews found 5 P0 protocol bugs in
the original implementation plan. Encoding protocol rules as a
constitutional principle prevents recurrence.

## Operational Constraints

### Technology Stack

- **Framework**: Next.js (latest stable, App Router, TypeScript)
- **API Layer**: tRPC v11 with HTTP batch link (MVP); WebSocket
  subscriptions as future enhancement
- **UI Components**: shadcn/ui + Tailwind CSS
- **Graph Visualization**: @xyflow/react (React Flow)
- **State Management**: Tanstack Query with polling (`refetchInterval`)
- **Historical Storage**: SQLite via better-sqlite3 + Drizzle ORM
  (deferred to Phase 5)
- **Validation**: Zod

### Architecture

- Single process: Next.js custom server + gateway WebSocket client +
  history collector (Phase 5).
- Custom server entry point: `server.ts` (executed via `tsx` in dev).
- Gateway client is a singleton instantiated on server start.
- tRPC serves as the API bridge between the server-side gateway client
  and the React frontend.

### Gateway Protocol

- Protocol version: 3
- Base methods: 91 (plus dynamic plugin methods)
- Events: 19
- Auth: token-based via `GATEWAY_AUTH_TOKEN`
- Transport: WebSocket at `ws://127.0.0.1:18789`

## Development Workflow

### Protocol Verification

Before implementing any new gateway RPC call:

1. Check `server-methods-list.ts` in the OpenClaw source to verify the
   method exists.
2. Check the `hello-ok` payload's `features.methods` array at runtime.
3. Use the `hasMethod()` client API to gate UI controls.

### Feature Implementation Order

1. Gateway connectivity proof (probe script).
2. Read-only tRPC procedures for the domain.
3. UI view consuming the procedures.
4. Mutation procedures (after reads are verified).
5. UI controls for mutations (capability-gated).
6. Historical persistence (SQLite, Phase 5).

### Testing

- Integration tests against the live gateway for connectivity and RPC.
- Component tests for UI views with mocked tRPC responses.
- The gateway probe script (`scripts/gateway-probe.ts`) serves as the
  smoke test for protocol compliance.

### Commit Discipline

- One commit per logical unit of work (task or sub-task).
- Commit messages: `feat:`, `fix:`, `docs:`, `refactor:` prefixes.
- No `git add -A` — stage specific files to avoid committing secrets
  or build artifacts.

## Governance

This constitution is the governing document for the Claw Dash project.
It supersedes ad-hoc decisions and convention disagreements when
conflicts arise.

### Amendment Procedure

1. Propose the amendment with rationale and scope of impact.
2. Assess version bump: MAJOR (principle removal or redefinition),
   MINOR (new principle or material expansion), PATCH (clarification
   or typo).
3. Update this document and increment the version.
4. Run consistency propagation against all dependent templates.
5. Produce a Sync Impact Report (HTML comment at top of this file).
6. Commit with message:
   `docs: amend constitution to vX.Y.Z (<summary>)`.

### Compliance

- All feature specifications, implementation plans, and task lists MUST
  pass a Constitution Check before work begins.
- The plan template (`.specify/templates/plan-template.md`) includes a
  mandatory Constitution Check gate that references this document.
- Code reviews MUST verify protocol fidelity (Principle VI) for any
  change touching gateway interactions.

### Runtime Guidance

Project-level runtime guidance lives in `CLAUDE.md` (for Claude Code),
`AGENTS.md` (for Codex), and `.agent/rules/` (for Antigravity). These
files MUST be consistent with this constitution but MAY provide
additional tool-specific detail.

**Version**: 1.0.0 | **Ratified**: 2026-02-21 | **Last Amended**: 2026-02-21
