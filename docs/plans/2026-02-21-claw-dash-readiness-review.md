# Claw Dash — Pre-Execution Readiness Review

**Date**: 2026-02-21
**Verdict**: **NO-GO**

## Executive Summary
The architectural vision is strong, and the gateway-first approach elegantly sidesteps file synchronization runtime overwrites. However, there are systemic, execution-breaking mismatches between the implementation plan and the OpenClaw Gateway runtime that guarantee immediate failure upon launch. These blockers must be corrected before executing any scaffolding.

---

## Blockers (Must-Fix Before Execution)

1. **Malformed Gateway Handshake [VERIFIED] (P0)**
   - **The Spec**: The client implementation in Task 2 sends raw `ConnectParams` directly (`this.ws!.send(JSON.stringify(params))`).
   - **The Reality**: OpenClaw's `message-handler.ts:257` strict-checks the first frame. It must be a valid `RequestFrame` formatted as `{ type: "req", id: "...", method: "connect", params: ConnectParams }`. 
   - **Impact**: The current plan will result in an immediate `1008 invalid handshake` WS disconnection.

2. **Systemic Method Naming Violation [VERIFIED] (P0)**
   - **The Spec**: Task 2 API client defines methods using colons (e.g., `sessions:list`, `chat:history`, `cron:runs`, `agents:create`).
   - **The Reality**: The OpenClaw gateway router strictly expects dot-notation (e.g., `sessions.list`, `chat.history`, `cron.runs`, `agents.create`).
   - **Impact**: Every single RPC call from the dashboard will fail immediately with an `error: unknown method` response, rendering the dashboard 100% broken on launch.

3. **Invalid `mode` Enum in Handshake [VERIFIED] (P0)**
   - **The Spec**: Task 2 configures the gateway client with `mode: "dashboard"`.
   - **The Reality**: `src/gateway/protocol/schema/primitives.ts` strictly validates `GatewayClientModeSchema` to a specific set of literals (`webchat`, `cli`, `ui`, `backend`, `node`, `probe`, `test`).
   - **Impact**: Parsing the handshake `ConnectParams` payload with `@sinclair/typebox` will throw an immediate schema validation error, disconnecting the WebSocket before authentication even begins.

4. **Missing `chat.inject` Method [VERIFIED] (P0)**
   - **The Spec**: The core value proposition of cross-agent orchestration relies on calling `chat:inject`.
   - **The Reality**: The *only* handlers present in `chat.ts` are `chat.history`, `chat.abort`, and `chat.send`. The `chat.inject` handler (and its corresponding schema) does not exist in the OpenClaw codebase.
   - **Impact**: The "Live Orchestration" feature cannot be built until OpenClaw implements this gateway method.

5. **Missing `sessions.usage` Method [VERIFIED] (P0)**
   - **The Spec**: The dashboard expects to call `sessions:usage` to pull trends for the SQLite database.
   - **The Reality**: `src/gateway/server-methods/sessions.ts` only exports `list`, `preview`, `resolve`, `patch`, `reset`, `delete`, and `compact`. There is no `usage` aggregate endpoint.
   - **Resolution**: Compute token usage by iterating over `sessions.list` metadata, which already contains token counts on the session entries.

---

## High-priority Risks

1. **SQLite Duplication Overhead [TENTATIVE] (P1)**
   - OpenClaw retains native state (e.g., `cron.runs` history and robust session logs). Re-syncing this into an embedded SQLite database inside Next.js creates high upfront complexity before a single UI element is visible. State desync risk is high: if the Next.js server crashes, historical snapshots for that window are lost forever.

2. **Client Resiliency During Next.js Dev [GUESS] (P1)**
   - Next.js Fast Refresh drops in-memory state. A persistent WebSocket client singleton in a Next.js custom server might leak connections, lose subscriptions, or fail to re-bind event emitters during active development hot-reloads.

3. **Auth Token Parsing Fragility [VERIFIED] (P2)**
   - `grep GATEWAY_AUTH_TOKEN ... | cut -d= -f2` assumes a single `=` and no quotes in the `.env` file, which is highly brittle. 

4. **Hardcoded URLs [VERIFIED] (P2)**
   - Relying on `localhost:18789` throughout the Next.js configuration is brittle if OpenClaw is running on a custom port.

---

## Full 8-Section Review

### 1. Architecture Assessment
- **Gateway-first**: Sound and robust. By relying entirely on the gateway, the dashboard is immune to OpenClaw runtime file race conditions (like the known issues with `cron/jobs.json`).
- **Single-process Next.js**: Valid for a local dashboard, though you must take care with memory leaks on dev hot reloads.
- **SQLite History**: Good for long-term trends, but delays MVP time-to-value given what the gateway already provides natively.

### 2. Gap Analysis
- Missing endpoint exposure in `server-methods-list.ts` (as noted in Blockers).
- Handshake protocol violation and enum validation failure.
- Method naming format is fundamentally broken.
- The `client.ts` design doesn't cleanly track or await the `ResponseFrame` for the initial connect request to cleanly handle auth failures; it only listens for the `hello-ok` event broadcast.

### 3. Risk Register (Prioritized)
- **P0**: Protocol handshake drops (`GatewayClientModeSchema`, missing `RequestFrame`), missing endpoints (`chat.inject`, `sessions.usage`), and dot-notation validation failures on RPC methods.
- **P1**: State desync and Next.js Fast Refresh memory leaks.
- **P2**: Brittleness of `grep` based auth token retrieval.
- **P3**: `better-sqlite3` native binaries sometimes fail to compile smoothly with Next.js Turbopack workflows.

### 4. Scope Recommendations (Cut/Add/Defer)
- **Defer**: Phase 2 SQLite implementation. Build the UI relying only on Gateway RPC (which already provides `sessions.list` and `cron.runs`). Add SQLite later for long-term trends.
- **Cut**: Command palette (⌘K) for MVP. Focus purely on the topology and transcript views.
- **Add**: Immediately patch OpenClaw's `server-methods-list.ts` to expose the necessary orchestration methods (`chat.inject`) and allow `"dashboard"` client mode before generating the dashboard repo.

### 5. Technical Corrections
- **Protocol**: Change `client.ts` handshake to: 
  ```typescript
  const frame: RequestFrame = { type: "req", id: randomUUID(), method: "connect", params: {...} };
  this.ws!.send(JSON.stringify(frame));
  ```
- **API**: Rewrite all method strings from `category:method` to `category.method`.
- **API**: Add `chat.inject` back into OpenClaw, OR pivot the dashboard to use `chat.send` with a system/invisible flag.

### 6. Implementation Order Corrections
- Move **Task 6 (UI Shell)** and **Views (Tasks 7-11)** *before* **Database (Task 4-5)**. Seeing the UI stream data directly from `getGateway()` validates the core value proposition instantly and proves orchestration works prior to building a full Drizzle schema.

### 7. MVP Definition
A working Next.js app that connects to the gateway, bypasses SQLite completely, and renders:
- System Topology (React Flow)
- Live Session Workspace (streaming `chat` events)
- Cron status grid (via `cron.list`)

### 8. Go/No-Go Verdict
**NO-GO**. Execution is blocked. The implementation plan will immediately hit a brick wall due to the `ConnectParams` wrapper bug, invalid enum types, and unavailable Gateway API methods. Please fix the OpenClaw API and client handshake code before proceeding to generate the repo.

---

## Drift Matrix (Doc vs Runtime/Source)

| Feature / Assumption | Spec / Design Doc | OpenClaw Source / Runtime | Impact | Severity |
|----------------------|-------------------|--------------------------|--------|----------|
| Handshake Format | Sends bare `ConnectParams` | `message-handler.ts:257` requires `RequestFrame` | Instant disconnect on startup | P0 |
| Client Mode | Mode is `"dashboard"` | `GatewayClientModeSchema` prohibits `"dashboard"` | Instant validation failure | P0 |
| Method Separator | Uses colons (e.g. `cron:list`) | Requires dots (e.g. `cron.list`) | Unknown Method error for all RPCs | P0 |
| `chat.inject` | Assumed available for orchestration | Missing from `server-methods-list.ts` and `chat.ts` | Complete orchestration failure | P0 |
| `sessions.usage` | Listed in client RPC methods | Missing from `server-methods` (no global usage) | Usage stats 404s | P0 |
| `exec-approval:request`| Uses hyphen separator in doc | Actually `exec.approval.request` | Typo in docs, plan uses dots | P3 |
| Cron Overwrites | Risk flagged in prompt | Avoided by using RPC `cron.list` | Safely mitigated | None |
| Auth Device Identity | Dashboard assumes no pairing needed | Bypassed locally via `sharedAuthOk` | Works securely locally | None |

## Actionable Pre-execution Checklist

- [ ] **FAIL**: Fix `client.ts` spec to wrap handshake in `RequestFrame`.
- [ ] **FAIL**: Fix `client.ts` spec to use dot-notation for RPC methods.
- [ ] **FAIL**: Fix `client.ts` spec to use `"ui"` or `"backend"` mode instead of `"dashboard"`.
- [ ] **FAIL**: Add `chat.inject` to `BASE_METHODS` and implement in OpenClaw (or pivot dashboard to `chat.send`).
- [ ] **FAIL**: Replace `sessions.usage` dependency with simple client-side aggregation over `sessions.list`.
- [x] **PASS**: Verify protocol version (V3 exactly matches client and server).
- [x] **PASS**: Validate session and cron data models match existing OpenClaw schemas.
- [ ] **FAIL**: Re-order implementation plan to defer SQLite and prioritize visual UI + WS integration.
