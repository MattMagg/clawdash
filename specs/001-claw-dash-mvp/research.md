# Research: Claw Dash MVP

**Feature**: 001-claw-dash-mvp
**Date**: 2026-02-21
**Status**: Complete — all unknowns resolved

## R-001: Gateway Handshake Protocol

**Question**: What is the correct handshake sequence for connecting to the
OpenClaw gateway as a dashboard client?

**Decision**: Handshake MUST be a `RequestFrame` with `method: "connect"` wrapping
`ConnectParams`. Raw ConnectParams sent directly on WebSocket open will be rejected
with code 1008 (invalid handshake).

**Rationale**: Verified against OpenClaw source `message-handler.ts:255-261`. The
gateway parses the first message as a generic frame, checks `type === "req"` and
`method === "connect"`, then extracts params. Any other format triggers immediate
disconnection.

**Alternatives considered**:
- Raw ConnectParams (original plan): REJECTED — gateway rejects non-RequestFrame messages.
- Standalone `hello` frame type: REJECTED — gateway only accepts `type: "req"`.

**Source**: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:255-261`

---

## R-002: Client Mode Enum

**Question**: What client mode should the dashboard use?

**Decision**: Use `"backend"`. The dashboard is a backend service consuming the
gateway API, not a user-facing chat interface.

**Rationale**: Valid modes from `client-info.ts:22-30`: `webchat`, `cli`, `ui`,
`backend`, `node`, `probe`, `test`. The mode `"dashboard"` does NOT exist. Using
`"backend"` correctly identifies the dashboard as a programmatic consumer.

**Alternatives considered**:
- `"dashboard"` (original plan): REJECTED — not a valid enum value, causes handshake rejection.
- `"ui"`: Valid but semantically misleading — `ui` implies a native OpenClaw UI client.
- `"probe"`: Used for the connectivity probe script, not for the persistent dashboard connection.

**Source**: `/Users/matthewmaggio/openclaw/src/gateway/protocol/client-info.ts:22-30`

---

## R-003: Client Role

**Question**: What role should the dashboard request?

**Decision**: Use `"operator"`. This grants full access to all RPC methods
including mutations.

**Rationale**: The only valid roles are `"operator"` and `"node"`. The role
`"admin"` does NOT exist in the gateway. `"operator"` is the correct role for
the single-operator dashboard.

**Alternatives considered**:
- `"admin"` (original plan): REJECTED — not a valid enum value.
- `"node"`: Valid but semantically wrong — `node` is for cluster node connections.

**Source**: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:341-342`

---

## R-004: Scope Handling for Non-Device Connections

**Question**: Should the dashboard specify scopes (e.g., `["*"]`) in the connect
params?

**Decision**: Omit scopes entirely from `ConnectParams`. Non-device-bound
connections have their scopes cleared regardless of what is sent.

**Rationale**: `message-handler.ts:482-492` shows that for connections without
`deviceFamily` set, scopes are cleared to an empty array. Sending `["*"]` is
silently discarded. Omitting avoids confusion.

**Source**: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:482-492`

---

## R-005: Missing RPC Methods

**Question**: Do `chat.inject` and `sessions.usage` exist as callable gateway
methods?

**Decision**:
- `chat.inject` does NOT exist as a wired method. The schema
  (`ChatInjectParamsSchema`) exists in `logs-chat.ts` but the method is not
  registered in `server-methods-list.ts`. Use `chat.send` instead.
- `sessions.usage` does NOT exist anywhere. Compute token usage client-side
  by aggregating `inputTokens`/`outputTokens` from `sessions.list` results.

**Rationale**: Verified by searching all 91 entries in `server-methods-list.ts`.
Neither method appears. The `chat.send` method is confirmed to exist and handles
sending messages into sessions.

**Alternatives considered**:
- Implementing `chat.inject` in OpenClaw: REJECTED — out of scope for MVP, requires OpenClaw contribution.
- Requesting new `sessions.usage` endpoint: REJECTED — client-side aggregation is sufficient for MVP scale.

**Source**: `/Users/matthewmaggio/openclaw/src/gateway/server-methods-list.ts`

---

## R-006: Event Name Convention

**Question**: What naming convention do gateway events use?

**Decision**: Dot notation throughout. Example: `update.available` (not
`update-available`).

**Rationale**: Confirmed in `events.ts:3` where `GATEWAY_EVENT_UPDATE_AVAILABLE`
is defined as `"update.available"`. All 19 event types use dot notation.

**Source**: `/Users/matthewmaggio/openclaw/src/gateway/events.ts`

---

## R-007: Method Count

**Question**: How many RPC methods does the gateway expose?

**Decision**: 91 base methods + dynamic plugin methods (variable). The base
method count is defined as `BASE_METHODS` in `server-methods-list.ts`.

**Rationale**: Counted from source. Both external reviews reported different
numbers (89 and 95); both were incorrect. The actual count is 91.

**Source**: `/Users/matthewmaggio/openclaw/src/gateway/server-methods-list.ts:4-95`

---

## R-008: tRPC v11 + Next.js App Router Integration

**Question**: What is the recommended pattern for tRPC v11 with Next.js App
Router and Tanstack Query?

**Decision**: Use `@trpc/tanstack-react-query` with `createTRPCContext` for
React hooks. Server-side uses `fetchRequestHandler` from
`@trpc/server/adapters/fetch` in an App Router catch-all route
(`/api/trpc/[trpc]/route.ts`). Transport is HTTP batch link for MVP.

**Rationale**: tRPC v11 provides first-class Tanstack Query integration via
`@trpc/tanstack-react-query`. The `httpBatchLink` enables efficient request
batching, and `refetchInterval` on query options provides polling-based live
updates without WebSocket subscriptions.

**Alternatives considered**:
- tRPC WebSocket subscriptions: DEFERRED to Phase 5+ — adds complexity (WS adapter, subscription management) without MVP benefit for a single-operator dashboard.
- Direct fetch calls: REJECTED — loses type safety and batching.
- Server components with RSC: REJECTED — polling-based live updates require client-side Tanstack Query.

---

## R-009: @xyflow/react for System Topology

**Question**: What is the best approach for the system topology graph?

**Decision**: Use `@xyflow/react` (React Flow v12+) with custom node types for
agents, cron jobs, and channels. Layout computed programmatically based on
agent count and relationships.

**Rationale**: @xyflow/react is the de facto standard for interactive node
graphs in React. It supports custom node rendering, edge types, and
click-to-navigate interaction. The constitution mandates it explicitly.

**Alternatives considered**:
- D3.js: REJECTED — lower-level, requires more boilerplate for interactive node graphs.
- Cytoscape: REJECTED — less React-native integration.
- Static SVG: REJECTED — not interactive (clicking nodes should navigate).

---

## R-010: Polling vs Real-Time Strategy

**Question**: Should the MVP use WebSocket subscriptions or HTTP polling?

**Decision**: HTTP polling via Tanstack Query `refetchInterval: 5000` for MVP.
WebSocket subscriptions deferred to Phase 5+.

**Rationale**: For a single-operator local dashboard, 5-second polling intervals
provide sufficient freshness while keeping the architecture simple. The gateway
already sends events over the WebSocket connection; these can be used later for
push-based updates. HTTP batch polling via tRPC is simpler to implement, debug,
and doesn't require managing a second WebSocket connection (browser → Next.js
server).

**Alternatives considered**:
- tRPC WS subscriptions (Phase 5+): Better latency but adds complexity. Not needed for single operator.
- Server-Sent Events (SSE): Possible but tRPC doesn't natively support SSE links.

---

## R-011: SQLite Deferral Strategy

**Question**: When should SQLite persistence be introduced?

**Decision**: Defer to Phase 5 (after all UI views are built and verified).
Activity events stored in-memory ring buffer (last 1000 events) for MVP.

**Rationale**: Both independent reviews recommended building UI before
persistence. Proving the read layer and RPC integration first validates
correctness before adding a storage dependency. In-memory event buffering is
sufficient for MVP — the dashboard is local and restarts are acceptable.

**Alternatives considered**:
- SQLite in Phase 2 (original plan): REJECTED — introduces dependency before UI is verified.
- Skip SQLite entirely: REJECTED — needed for historical trends and 90-day retention in final product.

---

## R-012: Token Resolution Pattern

**Question**: How should the dashboard resolve the gateway auth token?

**Decision**: Robust line-by-line `.env` parser that handles both quoted and
unquoted values. Priority: (1) `OPENCLAW_GATEWAY_TOKEN` env var, (2) read
`GATEWAY_AUTH_TOKEN` from `~/.openclaw/.env`.

**Rationale**: The readiness review flagged the original `grep | cut` approach
as brittle. Quoted values (`"token_value"` or `'token_value'`) are common in
.env files and must be handled. A simple line-by-line parser with quote
stripping is reliable without requiring a third-party .env library.

**Alternatives considered**:
- `grep GATEWAY_AUTH_TOKEN ~/.openclaw/.env | cut -d= -f2` (original plan): REJECTED — fails on quoted values.
- dotenv package: REJECTED — unnecessary dependency for reading a single variable from a known file.
