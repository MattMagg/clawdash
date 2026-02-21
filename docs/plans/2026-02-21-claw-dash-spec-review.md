# Claw Dash Spec Review

**Date:** 2026-02-21  
**Reviewer:** Codex (senior engineering readiness review)  
**Scope:** Pre-execution review only (no implementation performed)

---

## Executive Summary

**Verdict: NO-GO for implementation until P0 blockers are resolved.**

The overall product direction is sound (local dashboard, gateway-first data flow, SQLite for history), but the current implementation plan contains protocol/auth assumptions that are incompatible with the current OpenClaw gateway behavior. If execution starts from the current plan unchanged, initial connectivity and method access are likely to fail before UI work can deliver value.

Top blockers:

1. Gateway handshake flow in the plan does not match current server handshake contract.
2. Planned client metadata (`mode`, `role`, `scopes`) is invalid or insufficient for usable RPC access.
3. Method/event naming and capability counts in docs are drifted from runtime/source-of-truth.

---

## Blockers (Must Fix Before Execution)

### [P0] Handshake Contract Mismatch

- Plan expects raw `ConnectParams` over WS and top-level `hello-ok` frame.
  - Evidence: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-implementation.md:401`
  - Evidence: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-implementation.md:407`
- Gateway requires a request frame with `method: "connect"` before normal RPC.
  - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:257`
  - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:260`
  - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:922`

### [P0] Auth/Scope Strategy Not Viable as Written

- Plan uses `mode: "dashboard"`, `role: "admin"`, `scopes: ["*"]`.
  - Evidence: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-implementation.md:395`
  - Evidence: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-implementation.md:398`
  - Evidence: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-implementation.md:399`
- Gateway validates client ID/mode enums and only accepts role `operator|node`.
  - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/primitives.ts:11`
  - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/primitives.ts:15`
  - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:341`
- Scopes are cleared when device identity is not bound; this can remove practical access.
  - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:482`
  - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:513`

### [P0] Doc/Runtime Protocol Drift

- Docs state `95 RPC methods`, but current advertised methods are 89.
  - Evidence: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-review-prompt.md:37`
  - Evidence: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-implementation.md:17`
  - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/server-methods-list.ts:4`
- Docs use colon-style names (`chat:inject`), gateway uses dot-style (`chat.inject`).
  - Evidence: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-design.md:70`
  - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/logs-chat.ts:55`

---

## 1) Architecture Assessment

### Overall Direction

- **[VERIFIED]** Local-only hosting is appropriate for single-operator usage and local OpenClaw runtime dependencies.
- **[VERIFIED]** Gateway-first data flow is the right default abstraction boundary for dashboard reads/controls.
- **[VERIFIED]** SQLite as embedded historical store is sufficient for early trending workloads.

### Critical Architecture Concern

- **[VERIFIED]** The chosen architecture is viable, but the current auth/handshake assumptions make the present execution sequence non-viable. Architecture should proceed only after a gateway connectivity/auth contract checkpoint is completed first.

### Additional Notes

- **[TENTATIVE]** A single process (Next custom server + gateway client + collector) is acceptable for MVP, but should include explicit degraded mode and reconnect state handling before advanced UI work.

---

## 2) Gap Analysis

1. Missing explicit dashboard auth model compatible with device-bound scope enforcement.
2. Missing canonical protocol map generated from source/runtime to prevent naming drift.
3. Missing formal degraded/offline UX requirements for gateway unavailable/restart states.
4. Missing acceptance criteria for reconnect, event gaps, and cache invalidation semantics.
5. Missing decision on real subscriptions vs polling-only MVP despite claiming WS subscriptions.
6. Missing retention and pruning policy validation against expected event volume growth.
7. Missing preflight validation phase before broad UI/task expansion.

---

## 3) Risk Register

| ID | Priority | Risk | Trigger | Impact | Mitigation |
|---|---|---|---|---|---|
| R1 | P0 | Handshake contract mismatch | Implementing sample client as written | Immediate connection failure | Lock handshake to `req/connect` contract and validate with live probe first |
| R2 | P0 | Insufficient RPC permissions | Non-device token client with cleared scopes | Most dashboard operations fail | Define supported client identity/auth path before coding features |
| R3 | P1 | Method/event drift | Using doc names/counts as truth | Broken RPC/event wiring | Generate constants from gateway source/hello payload |
| R4 | P1 | Transport inconsistency | Building to WS subscriptions while using HTTP-only tRPC setup | Rework in API/client layer | Decide one MVP transport strategy and align all plan sections |
| R5 | P1 | Broken runbook commands | Following current start/test instructions | Local setup friction and false negatives | Correct scripts/test tooling before feature tasks |
| R6 | P2 | Over-scoped MVP | Implementing all 14 tasks before first usable slice | Delayed validation and higher rework | Cut to minimal observable/control MVP |
| R7 | P2 | Historical storage growth uncertainty | High event throughput with no verified retention plan | Future performance/storage pressure | Add measured retention checks and pruning verification |

---

## 4) Scope Recommendations

### Cut for MVP (Defer)

1. Full topology graph animation/orchestration visualization polish.
2. Command palette.
3. Browser notifications.
4. Dark mode and non-essential polish.
5. Config editing (keep read-only initially).

### Add for MVP

1. Connection/auth diagnostics panel (handshake status, scope visibility, capability snapshot).
2. Explicit degraded mode when gateway or privileged methods unavailable.
3. Capability-aware UI (hide/disable controls when method unavailable or unauthorized).

### Keep for MVP

1. System health summary.
2. Session list + basic drill-in transcript read.
3. Cron status list + run history read.
4. Minimal control actions only after auth contract is validated.

---

## 5) Technical Corrections

1. Replace raw `ConnectParams` send with request frame `type=req, method=connect`.
   - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:257`
2. Parse `hello-ok` from response payload, not standalone frame.
   - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:922`
3. Use valid client metadata enums for `client.id` and `client.mode`.
   - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/primitives.ts:11`
   - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/primitives.ts:15`
4. Replace invalid role/scopes assumptions with gateway-compatible scope model.
   - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:341`
   - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/server/ws-connection/message-handler.ts:482`
5. Standardize method/event naming to dot notation and runtime constants.
   - Evidence: `/Users/matthewmaggio/openclaw/src/gateway/events.ts:3`
6. Fix mismatch between “WS subscriptions” claim and HTTP-only tRPC usage.
   - Evidence: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-implementation.md:7`
   - Evidence: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-implementation.md:1223`

---

## 6) Implementation Order Corrections

1. **Preflight Task 0:** Gateway auth/handshake compatibility proof.
2. **Task 1:** Canonical protocol contract extraction (methods/events/types used by dashboard).
3. **Task 2:** Minimal backend API for read-only health/sessions/cron.
4. **Task 3:** Minimal UI shell with connection status + read-only data views.
5. **Task 4:** History collector and retention verification.
6. **Task 5:** Controlled write actions (inject/abort/cron run) with capability gating.
7. **Task 6+:** Advanced views (topology, command palette, polish).

This ordering minimizes rework by proving access and contracts before interface expansion.

---

## 7) MVP Definition

### Minimum Useful v1

1. Gateway connectivity/auth visibility.
2. Live read-only system status.
3. Sessions list and transcript history view.
4. Cron list and recent run history.
5. Basic activity feed from gateway events.
6. Clear offline/degraded states.

### Explicitly Out of MVP

1. Full orchestration graph UX.
2. Command palette.
3. Notifications.
4. Theme/polish enhancements.
5. Config mutation features.

---

## 8) Go/No-Go Verdict

**Current verdict: NO-GO.**

Execution should begin only after these pass/fail gates are green:

1. Handshake contract verified against current gateway.
2. Auth model supports required read methods under real runtime constraints.
3. Method/event naming and counts aligned to runtime/source constants.
4. Updated plan reflects corrected transport strategy and startup/test tooling.

---

## Doc vs Runtime/Source Drift Matrix

| Topic | Plan/Doc Claim | Runtime/Source Fact | Impact | Required Action |
|---|---|---|---|---|
| Handshake frame | Raw connect params as first payload | Handshake must be `req/connect` | Connection fails | Rewrite gateway client handshake |
| Hello shape | `hello-ok` top-level frame handling | `hello-ok` in `res.payload` for connect | Parse failure | Update frame parser logic |
| Client mode/role/scopes | `dashboard` + `admin` + `*` | Enforced enums and roles; scope model stricter | Auth rejection or limited access | Adopt valid identity/scope strategy |
| Method naming | Colon style appears in docs | Dot style in gateway methods | Incorrect RPC wiring | Normalize all names to dot form |
| Update event name | `update-available` | `update.available` | Event listeners miss update notifications | Rename listener/event types |
| Capability count | 95 methods advertised | 89 currently advertised in method list | Planning inaccuracies | Regenerate capability baseline |
| Realtime transport | tRPC WS subscriptions claimed | Example uses HTTP batch links only | Architecture inconsistency | Pick and document one MVP approach |

---

## Pre-Execution Checklist (Pass/Fail)

1. **Gateway connect flow test**  
Pass: connect succeeds using correct request frame and parser.

2. **Auth capability test**  
Pass: required MVP read methods are callable under chosen auth model.

3. **Protocol contract sync**  
Pass: method/event constants match runtime/source-of-truth.

4. **Transport decision lock**  
Pass: plan consistently uses chosen transport strategy.

5. **Runbook sanity**  
Pass: startup/test commands run in a clean environment without missing tool assumptions.

6. **MVP scope lock**  
Pass: all non-MVP features are deferred from initial execution plan.

---

## Appendix: Live Probe Snapshot (2026-02-21)

- Protocol: `3`
- Advertised methods: `89`
- Advertised events: `19`
- Event naming includes: `update.available`
- Non-device token handshake path observed to have restricted method access in practice.

