# Claw Dash MVP — Consolidated Audit Report

**Date**: 2026-02-21
**Sources**: 6 independent audits (codebase analysis, frontend UI inspection, backend/API review, runtime testing, implementation review, post-MVP comprehensive audit)
**Method**: All findings cross-referenced and verified against actual source code before inclusion. Duplicates merged, false positives removed.

---

## Summary

| Severity | Count |
|----------|-------|
| CRITICAL | 6 |
| HIGH | 9 |
| MEDIUM | 12 |
| LOW | 5 |
| **Total** | **32** |

---

## CRITICAL

### C1. Transcript Crash on Block-Array Messages
- **File**: `src/components/sessions/transcript.tsx`
- **Issue**: Message renderer assumes `msg.content` and `msg.text` are strings: `const content = msg.content ?? msg.text ?? ""`. When the gateway returns complex block arrays (e.g. `[{ type: "text", text: "..." }]`), React throws `Objects are not valid as a React child` and the session workspace crashes entirely.
- **Verified**: Yes — the `??` operator does not catch arrays (truthy), so array content passes through to JSX rendering.

### C2. Production Start Path Broken
- **File**: `package.json:8`
- **Issue**: `"start": "NODE_ENV=production node server.js"` references `server.js` which does not exist. Only `server.ts` exists. `npm run start` fails immediately with `Cannot find module`.
- **Verified**: Yes — filesystem confirmed only `server.ts` present.

### C3. Session Send Missing idempotencyKey
- **Files**: `src/server/routers/sessions.ts:106-116`, `src/lib/gateway/client.ts:296-301`
- **Issue**: Gateway `chat.send` schema requires `idempotencyKey` but the dashboard send procedure omits it entirely. The Zod input schema only accepts `sessionKey`, `message`, and `label`. Core send action will fail at gateway validation.
- **Verified**: Yes — no idempotencyKey in router input schema or client method params.

### C4. XSS Vulnerability in ConfigViewer
- **File**: `src/components/system/config-viewer.tsx:7-63`
- **Issue**: `syntaxHighlight()` builds HTML strings via regex replacement with no entity escaping, rendered through `dangerouslySetInnerHTML`. Config values containing HTML (e.g. `<img src=x onerror=alert(1)>`) execute as JavaScript.
- **Verified**: Yes — no `escapeHtml()` or equivalent applied before template literal interpolation.

### C5. Gateway Client — Unguarded JSON.parse
- **File**: `src/lib/gateway/client.ts:113-114`
- **Issue**: `JSON.parse(data.toString())` in the WebSocket `message` handler has no try/catch. A malformed frame crashes the server process.
- **Verified**: Yes — no try/catch wrapping the parse call.

### C6. Activity Stream Filter Logic Bug
- **File**: `src/app/activity/page.tsx:10-18`
- **Issue**: Filter state defaults to `showAll: false` (triggering smart filtering that hides most events) but the UI doesn't communicate this. Filters are stored in `useState` only — no URL persistence, no `useSearchParams()`. Refreshing the page or navigating away resets all filters.
- **Verified**: Yes — no URL param reading/writing in the component.

---

## HIGH

### H1. No "New Session" Functionality
- **Files**: `src/app/sessions/page.tsx`, `src/components/sessions/controls-bar.tsx`, `src/components/sessions/session-list.tsx`
- **Issue**: No UI action exists to create a new agent session. Sessions page only lists existing sessions. Controls bar only has Send/Abort for existing sessions. This is the primary use case of the dashboard.
- **Verified**: Yes — no create/new button or action found in any sessions-related component.

### H2. Session Patch Controls Missing
- **File**: `src/components/sessions/controls-bar.tsx:28`
- **Issue**: `canPatch` is computed (`!isOffline && methods.includes("sessions.patch")`) but never used. No UI controls exist for patching session label, changing model, or adjusting thinking level — all spec-required interactions.
- **Verified**: Yes — `canPatch` triggers a lint warning as unused variable. Only Send and Abort buttons are rendered.

### H3. Topology Graph → Sessions Filter Broken
- **Files**: `src/components/topology/system-graph.tsx:160`, `src/components/sessions/session-list.tsx:73`
- **Issue**: Clicking an agent node navigates to `/sessions?agent={agentId}`, but SessionList initializes `agentFilter` to `"all"` via local state. Neither the sessions page nor SessionList reads URL search params.
- **Verified**: Yes — no `useSearchParams()` in either file.

### H4. Command Palette Cron Data Shape Mismatch
- **File**: `src/components/command-palette.tsx:61-65`
- **Issue**: Command palette treats cron data as bare array (`(cronData ?? []) as Array<...>`) instead of unwrapping from `{ jobs: [...] }`. Cron items will not appear in palette results.
- **Verified**: Yes — other consumers (page.tsx, status-grid.tsx) correctly unwrap `.jobs` but command palette does not.

### H5. Command Palette Deep Links Not Consumed
- **Files**: `src/components/command-palette.tsx:96,131`, `src/app/sessions/page.tsx`, `src/app/cron/page.tsx`
- **Issue**: Palette navigates to `/sessions?agent={id}` and `/cron?job={id}` but neither destination page reads URL search params. Keyboard navigation intent is silently dropped.
- **Verified**: Yes — both destination pages lack `useSearchParams()` or `searchParams` prop usage.

### H6. Missing agents.files Procedure
- **Files**: `src/server/routers/agents.ts`, `specs/001-claw-dash-mvp/contracts/agents.ts:34`
- **Issue**: Contract defines `agents.files` (agent workspace file listing) but the router only implements `list` and `skills`. Runtime returns `No procedure found on path "agents.files"`.
- **Verified**: Yes — agents router exports only two procedures.

### H7. Mutation Controls Not Capability-Aware
- **File**: `src/components/cron/status-grid.tsx:250-303`
- **Issue**: Cron toggle/run buttons are gated only by `isOffline` status, not by method capability (`hasMethod`). Buttons remain enabled when the gateway doesn't support `cron.toggle` or `cron.run`. Contrast with controls-bar.tsx which correctly checks `methods.includes("chat.send")`.
- **Verified**: Yes — no capability check on cron mutation buttons.

### H8. Gateway Client — Pending Requests Not Cleaned on Error
- **File**: `src/lib/gateway/client.ts:183-185`
- **Issue**: The `close` handler correctly calls `rejectAllPending("Connection closed")`, but the `error` handler only emits the error event without rejecting pending requests. If a WebSocket error occurs without a subsequent close, pending RPC callers hang indefinitely.
- **Verified**: Yes — `ws.on("error", ...)` handler does not call `rejectAllPending()`.

### H9. Session Detail Page Fragile Data Access
- **File**: `src/app/sessions/[key]/page.tsx:44-56`
- **Issue**: Uses `sessions.list` to find a single session by key via `Record<string, unknown>` casts and `.find()`. If session isn't in the list (pagination, timing), page renders a stub. Multiple unsafe `as string` casts on potentially missing fields (`label`, `derivedTitle`, `displayName`).
- **Verified**: Yes — no dedicated session fetch; relies on full list scan with unsafe casts.

---

## MEDIUM

### M1. Data Shape Unwrapping Duplicated Across Consumers
- **Files**: `src/app/page.tsx:31-40`, `src/app/cron/page.tsx:28-30`, `src/components/cron/status-grid.tsx:99-100`
- **Issue**: The `(data as { jobs?: X })?.jobs ?? (Array.isArray(data) ? data : [])` pattern is copy-pasted in 3+ locations for cron data, plus separate unwrapping for channels. No shared utility.
- **Verified**: Yes — identical pattern in 3 files.

### M2. Gateway Client — Silent Token Resolution Failure
- **File**: `src/lib/gateway/index.ts:33-34`
- **Issue**: `resolveToken()` catches all file-read errors silently and returns empty string. If token file is missing or malformed, the client connects without auth and fails cryptically at handshake rather than surfacing the config issue at startup.
- **Verified**: Yes — bare `catch { /* fall through */ }` with no logging.

### M3. Lint Baseline Not Clean
- **Files**: `src/lib/gateway/__tests__/client.test.ts:35`, `scripts/gateway-probe.ts:202`, `src/components/home/recent-alerts.tsx:4`, `src/components/sessions/controls-bar.tsx:28`
- **Issue**: `npm run lint` reports 1 error (`no-explicit-any`) and 3 warnings (unused vars/imports). CI/quality gate risk.
- **Verified**: Yes — 4 lint issues confirmed.

### M4. Session List Missing Spec Fields
- **File**: `src/components/sessions/session-list.tsx:142-214`
- **Issue**: Session list renders Label, Kind, Model, Tokens, Last Activity, Origin — but omits an explicit Agent column and Status column per spec requirements. Agent filtering exists via dropdown but agent name isn't displayed in the table.
- **Verified**: Partial — most columns present but explicit Agent column missing.

### M5. Aggressive Global Polling Interval
- **File**: `src/lib/trpc/react.tsx:20-23`
- **Issue**: Global `refetchInterval: 5000` applied to ALL queries including relatively static data (config, models, agent list). Creates unnecessary network traffic.
- **Verified**: Yes — `defaultOptions.queries.refetchInterval` set to 5000 with no per-query overrides.

### M6. Stale Closure Risk in Gateway Event Listeners
- **File**: `src/lib/gateway/client.ts`
- **Issue**: When the client reconnects (`scheduleReconnect()`), old WebSocket listeners are not explicitly removed before creating a new connection. Old listeners on closed sockets cause memory leaks across reconnection cycles.
- **Verified**: Yes — no `removeAllListeners()` or `.off()` in reconnect/disconnect paths.

### M7. Capability Context Not Request-Scoped in tRPC
- **File**: `src/server/trpc.ts:4-7`
- **Issue**: tRPC context only exposes the gateway singleton, not a per-request capability snapshot. If capabilities change mid-request (reconnect), procedures see the new state. Components work around this by polling `system.health` separately.
- **Verified**: Yes — context returns `{ gateway: getGateway() }` only.

### M8. Cron Schedule Not Timezone-Aware
- **File**: `src/components/cron/status-grid.tsx:172-177`
- **Issue**: Cron expressions displayed raw without timezone context. `formatFutureTime()` and `formatRelativeTime()` use `Date.now()` (local time) but gateway timestamps may be in UTC. No timezone indicator shown.
- **Verified**: Yes — no timezone suffix or conversion in schedule display.

### M9. Event Collector — No Max Age Eviction
- **File**: `src/lib/collector/index.ts:127-132`
- **Issue**: Ring buffer evicts by count only (1000 cap). Events from hours/days ago persist alongside fresh ones if volume is low. Each entry stores a timestamp but it's never used for eviction.
- **Verified**: Yes — only `.slice()` by length, no age check.

### M10. Gateway Offline Check Not Synchronized
- **Files**: `offline-banner.tsx`, `controls-bar.tsx`, `status-grid.tsx`, `gateway-diagnostics.tsx`, `topbar.tsx`
- **Issue**: 5+ components independently call `useQuery(trpc.system.health.queryOptions())`. React Query deduplicates the actual network request, but the pattern isn't DRY — no shared `useGatewayHealth()` hook.
- **Verified**: Yes — same query in 5+ components with no shared abstraction.

### M11. Checklist Completion Overstates Readiness
- **File**: `specs/001-claw-dash-mvp/tasks.md`
- **Issue**: All 78/78 tasks marked complete, but critical gaps remain (broken production start, missing idempotencyKey, missing agents.files, session crash). Task completion is a false "ready" signal.
- **Verified**: Yes — confirmed by cross-referencing tasks with runtime findings.

### M12. Unsafe Double Type Casts Throughout Frontend
- **Files**: Multiple (page.tsx, cron/page.tsx, status-grid.tsx, sessions/[key]/page.tsx)
- **Issue**: Repeated `as unknown as Record<string, unknown>`, `as never[]`, and defensive unwrap patterns. No shared typed response wrappers or canonical entity interfaces exist.
- **Verified**: Yes — pattern confirmed in 4+ files.

---

## LOW

### L1. Recent Alerts Component Is Placeholder
- **File**: `src/components/home/recent-alerts.tsx:32`
- **Issue**: `const alerts: never[] = []` — always empty, always shows "No recent alerts". Fully static placeholder with no gateway data integration.
- **Verified**: Yes — hardcoded empty array.

### L2. Missing Mutation Success Feedback (Toasts)
- **Files**: `src/components/cron/status-grid.tsx`, `src/components/sessions/controls-bar.tsx`
- **Issue**: Mutations (Run Now, Toggle, Send, Abort) invalidate queries on success but provide no toast/notification confirming the action completed. Operators must check activity stream to verify.
- **Verified**: Yes — `onSuccess` only calls `invalidateQueries()`, no toast.

### L3. SystemGraph — No Empty State
- **File**: `src/app/page.tsx:92`
- **Issue**: Topology section conditionally hidden when `agents.length === 0` rather than showing an informative empty state like "No agents configured".
- **Verified**: Yes — `{agents.length > 0 && (...)}` hides section entirely.

### L4. Hardcoded Pagination Limits
- **Files**: Various list components
- **Issue**: Session list, cron runs, and activity feed use hardcoded limits without infinite scroll or "load more" functionality.
- **Verified**: Yes — no pagination beyond initial fetch limits.

### L5. Missing ARIA Labels on Interactive Elements
- **Files**: `src/components/cron/status-grid.tsx` (toggle switch), various icon buttons
- **Issue**: Toggle switches and icon-only buttons (Play, Abort) lack `aria-label` attributes for screen readers.
- **Verified**: Yes — toggle switch has `role="switch"` and `aria-checked` but no `aria-label`.

---

## Architecture Observations (Non-Actionable)

These are structural patterns to address when doing larger refactors, not standalone bugs:

1. **No Shared Entity Types** — `CronJob`, `Session`, `Agent` interfaces redefined inline in each consumer. A shared `types/` directory would reduce duplication.
2. **No Data Shape Normalization Layer** — Gateway responses have inconsistent wrapping (`{ jobs: [...] }`, `{ sessions: [...] }`, bare arrays). Each consumer unwraps independently.
3. **Gateway Client Returns `unknown`** — All RPC calls return `unknown`, forcing every consumer to cast. Typed wrappers or generic `call<T>()` would eliminate a class of bugs.
4. **No Integration Tests** — Zero test files beyond one gateway client test. Data shape mismatches discovered during e2e verification demonstrate the need for at least tRPC router integration tests.
