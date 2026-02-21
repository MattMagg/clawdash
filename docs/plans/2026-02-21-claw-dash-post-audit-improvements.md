# Claw Dash: Post-Audit Improvements (Expanded)

**Date**: 2026-02-21  
**Intent**: Identify high-impact, post-MVP improvement areas for the dashboard that improve maintainability, operator ergonomics, and long-term scalability.

## Scope Guardrails

- This document focuses on **improvements**, not line-item defect remediation.
- Existing audit-fix execution is tracked separately in `docs/plans/2026-02-21-claw-dash-audit-fixes.md`.
- These recommendations are grounded in current repository behavior and runtime checks, then translated into a staged roadmap.

---

## Evidence Snapshot (Current State)

1. **Global 5s polling is the default for all queries** via shared `QueryClient` defaults (`src/lib/trpc/react.tsx:21-23`).
2. **Response-shape coercion is repeated in UI components**, with many `as` casts and `Array.isArray` fallbacks:
   - Home page unwrapping (`src/app/page.tsx:30-69`)
   - Cron page/status grid unwrapping (`src/app/cron/page.tsx:28-31`, `src/components/cron/status-grid.tsx:98-103`)
   - System tab normalizers (`src/components/system/channels-status.tsx:24-44`, `src/components/system/models-list.tsx:19-33`, `src/components/system/skills-list.tsx:17-28`)
3. **Deep-link intent exists but is not a first-class route contract**:
   - Links emitted (`src/components/command-palette.tsx:96`, `src/components/command-palette.tsx:131`, `src/components/topology/system-graph.tsx:160`)
   - Destination pages do not parse URL search params (`src/app/sessions/page.tsx:1-48`, `src/app/cron/page.tsx:1-88`).
4. **Capability and connectivity checks are fragmented** across components:
   - Session controls compute capability (`src/components/sessions/controls-bar.tsx:26-29`)
   - Cron controls gate mostly on offline state (`src/components/cron/status-grid.tsx:102-104`, `src/components/cron/status-grid.tsx:254-287`)
5. **Activity/event retention is memory-only** with fixed depth (`MAX_EVENTS = 1000`) and no persistence (`src/lib/collector/index.ts:24`, `src/lib/collector/index.ts:129-132`).
6. **Config rendering currently uses HTML injection path** (`src/components/system/config-viewer.tsx:63`), which is fine for trusted local data today but brittle for future expanded deployment models.
7. **Operational scripts quality signal is noisy**:
   - `npm run build` passes.
   - `npm run start` fails due missing `server.js` target (`package.json:8`).
   - `npm run lint` scans generated worktree artifacts due broad script scope (`package.json:9`).

---

## Prioritized Improvement Roadmap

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

## P2: Operator Ergonomics (After Foundation)

### 5) Evolve Command Palette into Action Surface

**Why now**  
Palette currently acts mostly as navigation. It should become a top-level operator workflow tool.

**Plan**  
- Add typed command groups: navigation, inspect, and run actions.
- Add mutation actions with method-capability checks and confirmation for destructive paths.
- Add recent/frequent actions list and keyboard-only completion flow.

**Success criteria**  
- Common operator tasks (open session, run cron, jump to failing jobs) complete without pointer usage.
- Palette action success/failure feedback is explicit.

### 6) Build Incident-Focused Alerting in Home + Activity

**Why now**  
`RecentAlerts` is placeholder-only and event severity logic remains in-memory and mostly feed-local.

**Plan**  
- Implement alert derivation rules (consecutive cron errors, gateway disconnect/reconnect flapping, repeated approval denials, etc.).
- Add alert cards with acknowledgment/snooze state (local first).
- Link each alert to pre-filtered activity/session/cron views.

**Success criteria**  
- Home page surfaces meaningful active alerts without requiring manual feed scanning.
- Alert click-through always lands on a scoped investigation view.

### 7) Improve Graph Scalability and Navigation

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

### 8) Add Durable Event/History Storage

**Why now**  
Collector data is ephemeral and capped to a ring buffer; restarts lose incident history.

**Plan**  
- Add persistent append-only event log (SQLite-backed) with retention policy.
- Promote in-memory collector to hot cache, not source of truth.
- Add historical query endpoints for trend analytics and incident forensics.

**Success criteria**  
- Activity history survives process restarts.
- Trend views can query beyond in-memory window.

### 9) Multi-Gateway Profiles + Environment Switching

**Why now**  
Single endpoint assumptions constrain staging/production operations.

**Plan**  
- Define named gateway profiles (URL, token ref, labels).
- Add runtime profile switching in UI with safe reconnect semantics.
- Scope cache/queries per active profile.

**Success criteria**  
- Environment switch completes without app restart.
- Cross-environment data contamination is impossible by query key design.

### 10) Security and Deployment Hardening Path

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

1. **Foundation Sprint A**: DTO boundary + capability state standardization.
2. **Foundation Sprint B**: Route-state contract + event-driven invalidation baseline.
3. **Operator Sprint**: Palette actions + alert workflows + graph interaction improvements.
4. **Platform Sprint**: Durable history + multi-gateway profiles + hardening controls.

---

## Validation Targets

- **Reliability**: No runtime shape-cast failures from gateway response drift.
- **Responsiveness**: Critical UI updates reflected in <1s for active views.
- **Operator throughput**: Fewer clicks/route hops for common incident workflows.
- **Maintainability**: Reduced duplicated parsing/gating logic and clearer ownership boundaries.
