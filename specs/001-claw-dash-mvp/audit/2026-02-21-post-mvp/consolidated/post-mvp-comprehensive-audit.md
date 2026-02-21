# Claw Dash Post-MVP Comprehensive Audit

Date: 2026-02-21  
Scope: Codebase + runtime behavior + spec/task alignment  
Mode: Identify-only (no implementation, no fix planning)

## Executive Status

Overall implementation progress is substantial, but readiness is **not yet clear for execution** due to unresolved critical and high-severity gaps.

### Current Progress Snapshot
- `/Users/matthewmaggio/claw-dash/specs/001-claw-dash-mvp/tasks.md` shows `78/78` tasks checked complete.
- `npm run build` succeeds.
- Dev/runtime route reachability is mostly healthy (`/`, `/sessions`, `/cron`, `/activity`, `/system` return 200 in the active dev instance).
- Core API endpoints respond (`/api/trpc/system.health`, `/api/trpc/sessions.list`).
- Significant blockers and spec/contract drift remain (detailed below).

## Findings (Severity-Ordered)

## Critical

### C1 | Runtime | Production start path broken
- What is broken: `npm run start` points to a non-existent `server.js`.
- Evidence:
  - `/Users/matthewmaggio/claw-dash/package.json:8`
  - Runtime command output: `Cannot find module '/Users/matthewmaggio/claw-dash/server.js'`
- Impact: Production-mode launch path is currently unusable.

### C2 | Backend/API | Session send path omits required gateway field
- What is broken: Gateway `chat.send` schema requires `idempotencyKey`, but dashboard send flow does not provide it.
- Evidence:
  - `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/logs-chat.ts:34`
  - `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/logs-chat.ts:43`
  - `/Users/matthewmaggio/claw-dash/src/server/routers/sessions.ts:106`
  - `/Users/matthewmaggio/claw-dash/src/lib/gateway/client.ts:296`
- Impact: Core human-in-the-loop send action is at risk of runtime validation failure.

## High

### H1 | Backend/API | Missing `agents.files` procedure
- What is broken: Contract defines `agents.files`, router implementation does not expose it.
- Evidence:
  - `/Users/matthewmaggio/claw-dash/specs/001-claw-dash-mvp/contracts/agents.ts:34`
  - `/Users/matthewmaggio/claw-dash/src/server/routers/agents.ts:4`
  - Runtime check: `/api/trpc/agents.files` -> `No procedure found on path "agents.files"`
- Impact: Agent workspace file-list capability is unavailable via dashboard API.

### H2 | Frontend/UI | No visible “start/create session” action
- What is broken: Sessions UI shows browsing/inspection paths but no clear user action to initiate a new session.
- Evidence:
  - `/Users/matthewmaggio/claw-dash/src/app/sessions/page.tsx:8`
  - `/Users/matthewmaggio/claw-dash/src/components/sessions/session-workspace.tsx:52`
- Impact: Core operator workflow cannot be initiated from the dashboard UI.

### H3 | Frontend/UI | Session patch controls missing despite computed capability
- What is broken: `canPatch` is computed, but patch/model/thinking controls are not rendered.
- Evidence:
  - `/Users/matthewmaggio/claw-dash/src/components/sessions/controls-bar.tsx:28`
  - `/Users/matthewmaggio/claw-dash/src/components/sessions/controls-bar.tsx:79`
  - `/Users/matthewmaggio/claw-dash/specs/001-claw-dash-mvp/spec.md:221`
- Impact: Spec-required session config mutation interaction is not present.

### H4 | Frontend/UI + Backend/API boundary | Mutation controls not method-capability aware
- What is broken: Cron/session mutation affordances are not consistently gated by method capability; offline status is used as primary gate.
- Evidence:
  - `/Users/matthewmaggio/claw-dash/src/components/cron/status-grid.tsx:254`
  - `/Users/matthewmaggio/claw-dash/specs/001-claw-dash-mvp/spec.md:366`
  - `/Users/matthewmaggio/claw-dash/src/server/routers/cron.ts:28`
- Impact: UI can expose write actions when gateway capability support is absent.

## Medium

### M1 | Frontend/UI | Session list misses expected spec fields/filters
- What is incomplete: Session list does not expose all expected columns and explicit status/origin filtering behavior.
- Evidence:
  - `/Users/matthewmaggio/claw-dash/src/components/sessions/session-list.tsx:74`
  - `/Users/matthewmaggio/claw-dash/src/components/sessions/session-list.tsx:143`
  - `/Users/matthewmaggio/claw-dash/specs/001-claw-dash-mvp/spec.md:91`
- Impact: Reduced operational visibility and filtering control versus spec intent.

### M2 | Frontend/UI | Command palette cron source shape mismatch
- What is broken: Command palette treats cron payload as an array rather than unwrapping jobs from object shape.
- Evidence:
  - `/Users/matthewmaggio/claw-dash/src/components/command-palette.tsx:61`
  - Runtime data shape observation: `cron.list` returns `{ jobs: [...] }`
- Impact: Cron results can be missing from palette.

### M3 | Frontend/UI | Palette deep links not consumed by destination pages
- What is broken: Palette emits query-parameter deep links that destination pages do not read.
- Evidence:
  - `/Users/matthewmaggio/claw-dash/src/components/command-palette.tsx:96`
  - `/Users/matthewmaggio/claw-dash/src/components/command-palette.tsx:131`
  - `/Users/matthewmaggio/claw-dash/src/app/sessions/page.tsx:1`
  - `/Users/matthewmaggio/claw-dash/src/app/cron/page.tsx:1`
- Impact: Keyboard navigation intent is dropped after route transition.

### M4 | Runtime/Quality | Lint baseline not clean
- What is broken: Lint run reports 1 error and 3 warnings.
- Evidence:
  - `/Users/matthewmaggio/claw-dash/src/lib/gateway/__tests__/client.test.ts:35`
  - `/Users/matthewmaggio/claw-dash/scripts/gateway-probe.ts:202`
  - `/Users/matthewmaggio/claw-dash/src/components/home/recent-alerts.tsx:4`
  - `/Users/matthewmaggio/claw-dash/src/components/sessions/controls-bar.tsx:28`
- Impact: CI/quality gate risk and signal of unfinished polish.

### M5 | Delivery Progress | Checklist completion overstates practical readiness
- What is incomplete: Task checklist is fully checked, but unresolved contract/runtime/UX gaps remain.
- Evidence:
  - `/Users/matthewmaggio/claw-dash/specs/001-claw-dash-mvp/tasks.md`
  - Cross-referenced findings C1, C2, H1, H2, H3.
- Impact: Delivery status reporting can produce a false “ready” signal.

### M6 | Backend/API architecture | Capability context not request-scoped in tRPC context
- What is incomplete: Router context exposes gateway singleton only; capability awareness is pulled elsewhere and not centralized in request context.
- Evidence:
  - `/Users/matthewmaggio/claw-dash/src/server/trpc.ts:4`
- Impact: Inconsistent mutation gating behavior across layers.

## Low

### L1 | Frontend/UI | Recent Alerts tile is placeholder-only
- What is incomplete: Home alert section uses static empty data.
- Evidence:
  - `/Users/matthewmaggio/claw-dash/src/components/home/recent-alerts.tsx:30`
- Impact: Alert visibility affordance exists without operational content.

## Domain Summary
- Frontend/UI: H2, H3, H4, M1, M2, M3, L1
- Backend/API: C2, H1, H4, M6
- Runtime/Quality: C1, M4
- Delivery/Tracking: M5

## Audit Completion
- Parallel codebase + runtime inspection completed.
- Findings consolidated and severity/domain categorized.
- This report intentionally excludes fixes and fix-planning per audit constraints.
