# Claw Dash MVP — Comprehensive Audit Report

**Date**: 2026-02-21
**Scope**: Full codebase + UI audit after initial 78-task MVP implementation
**Purpose**: Identify all bugs, issues, and improvement areas before entering fix/optimization lifecycle

---

## Severity Legend

| Level | Meaning |
|-------|---------|
| **CRITICAL** | Crashes, security vulnerabilities, or data corruption — must fix before any user testing |
| **HIGH** | Broken features, navigation failures, or significant UX gaps — core functionality impaired |
| **MEDIUM** | Incorrect behavior, missing error handling, type safety gaps — degraded experience |
| **LOW** | Polish, performance, accessibility, minor UX — nice to have |

---

## CRITICAL Issues

### C1. XSS Vulnerability in ConfigViewer
- **File**: `src/components/system/config-viewer.tsx:7-63`
- **Issue**: `syntaxHighlight()` builds HTML strings via regex replacement with no escaping, rendered through `dangerouslySetInnerHTML`. If gateway config contains malicious strings (e.g. `"<img src=x onerror=alert(1)>"`), arbitrary JS executes.
- **Fix direction**: Replace with a safe syntax highlighter or escape HTML entities before wrapping in spans.

### C2. Session Detail Page Fragile Data Access
- **File**: `src/app/sessions/[key]/page.tsx:44-56`
- **Issue**: Uses `sessions.list` to find a single session by key, then accesses properties via `Record<string, unknown>` casts. If the session list doesn't include the target key (pagination, timing), the page renders a stub with no history context. Multiple unsafe `as string` casts on potentially missing fields.
- **Fix direction**: Use a dedicated session lookup (or preview endpoint with correct data shape handling), add proper null checks.

### C3. Gateway Client — Unguarded JSON.parse
- **File**: `src/lib/gateway/client.ts:113-171`
- **Issue**: `JSON.parse(data.toString())` in the WebSocket `message` handler has no try/catch. A malformed frame from the gateway crashes the entire server process.
- **Fix direction**: Wrap in try/catch, log malformed frames, skip processing.

### C4. Activity Stream Filter Logic Bug
- **File**: `src/app/activity/page.tsx:17-35`
- **Issue**: The `showAll` filter default is `false`, which triggers the collector's smart filtering (hiding tick, presence, intermediate chat deltas). But the filter controls don't clearly communicate this — the UI appears to show "all" events when it's actually filtering. Additionally, filter state resets on every page navigation since it's local `useState` with no URL persistence.
- **Fix direction**: Sync filter state with URL search params; clarify default filter behavior in UI.

---

## HIGH Issues

### H1. No "New Session" Functionality
- **Files**: `src/app/sessions/page.tsx`, `src/components/sessions/controls-bar.tsx`
- **Issue**: There is no way to create a new agent session from the dashboard. The sessions page only lists existing sessions. The controls bar only has Send/Abort for existing sessions. This is the primary use case of the dashboard.
- **Fix direction**: Add "New Session" button (agent selector + optional initial message) that calls a session creation gateway method.

### H2. Topology Graph Agent Click -> Sessions Filter Broken
- **Files**: `src/components/topology/system-graph.tsx:156-164`, `src/components/sessions/session-list.tsx:73-76`
- **Issue**: Clicking an agent node navigates to `/sessions?agent={agentId}`, but `SessionList` initializes `agentFilter` to `"all"` via local state and never reads URL search params. The filter parameter is silently ignored.
- **Fix direction**: Read `?agent=` search param in sessions page, pass as initial filter to SessionList.

### H3. Command Palette Cron Job Selection Not Consumed
- **Files**: `src/components/layout/command-palette.tsx:124-138`, `src/app/cron/page.tsx`
- **Issue**: Command palette navigates to `/cron?job={jobId}`, but the cron page doesn't read this query parameter to auto-select/highlight the targeted job.
- **Fix direction**: Read `?job=` param in cron page, pass to StatusGrid for auto-selection.

### H4. Transcript Uses Array Index as React Key
- **File**: `src/components/sessions/transcript.tsx:46`
- **Issue**: `key={i}` on message divs. If messages are filtered, reordered, or streamed incrementally, React will misidentify DOM elements causing wrong styling, scroll jumps, and stale content.
- **Fix direction**: Use a composite key like `${msg.role}-${msg.timestamp}-${i}` or a message ID if available.

### H5. Unsafe Double Type Casts Throughout Frontend
- **Files**: Multiple — `src/app/page.tsx:31-40`, `src/app/cron/page.tsx`, `src/components/cron/status-grid.tsx:98-100`, `src/components/system/gateway-diagnostics.tsx`
- **Issue**: Pattern of `(data as { jobs?: X })?.jobs ?? (Array.isArray(data) ? data : [])` repeated in 3+ locations for the same cron data shape. Also `as unknown as Record<string, unknown>` and `as never[]` casts that bypass type safety entirely.
- **Fix direction**: Create typed response wrapper utilities (e.g., `unwrapCronList(data)`) to centralize data shape handling and eliminate scattered unsafe casts.

### H6. Gateway Client — No Pending Request Cleanup on Disconnect
- **File**: `src/lib/gateway/client.ts`
- **Issue**: When the WebSocket disconnects, pending RPC requests (stored in a Map with resolve/reject callbacks) are never rejected. Callers wait indefinitely for responses that will never arrive.
- **Fix direction**: On `close`/`error`, iterate pending requests and reject them all with a connection error.

### H7. Gateway Client — Silent Token Resolution Failure
- **File**: `src/lib/gateway/index.ts`
- **Issue**: `resolveToken()` catches file-read errors silently and returns `undefined`. If the token file is missing or malformed, the gateway connects without auth and fails cryptically later rather than surfacing the real problem at startup.
- **Fix direction**: Log a clear warning when token resolution fails; surface auth config issues early.

### H8. Missing Error Propagation in Async Route Handler
- **File**: `src/app/api/trpc/[trpc]/route.ts` (or equivalent)
- **Issue**: The tRPC HTTP handler may not properly propagate async errors from gateway calls, potentially causing unhandled promise rejections instead of proper HTTP error responses.
- **Fix direction**: Verify error propagation chain from gateway -> tRPC procedure -> HTTP response.

---

## MEDIUM Issues

### M1. Data Shape Mismatch — Repeated Unwrapping Pattern
- **Files**: `src/app/page.tsx:31-40`, `src/app/cron/page.tsx`, `src/components/cron/status-grid.tsx:98-100`
- **Issue**: `cron.list` returns `{ jobs: [...] }` but 3 separate components each independently unwrap this with duplicated unsafe cast logic. Same pattern for channels (`{ channels: {...} }`).
- **Fix direction**: Either transform at the tRPC router level (normalize response shapes) or create shared typed unwrap utilities.

### M2. Session Controls Bar — Offline State UX
- **File**: `src/components/sessions/controls-bar.tsx`
- **Issue**: When gateway is offline, the send button is disabled but the text input still appears active/editable, giving the impression you can type and send. The "Gateway disconnected" message could be more prominent.
- **Fix direction**: Visually disable the entire input area when offline, not just the button.

### M3. Cron Schedule Not Timezone-Aware
- **File**: `src/components/cron/status-grid.tsx:172-177`
- **Issue**: Cron expressions displayed raw without timezone context. `formatFutureTime()` and `formatRelativeTime()` use `Date.now()` (local time) but gateway timestamps may be in UTC.
- **Fix direction**: Display timezone alongside schedule, or normalize all times to local.

### M4. Run History — Potential Non-Unique Keys
- **File**: `src/components/cron/run-history.tsx` (if exists)
- **Issue**: Cron run history entries may lack unique IDs, falling back to array index keys.
- **Fix direction**: Use composite key from job ID + timestamp.

### M5. Event Collector — No Max Age Eviction
- **File**: `src/lib/collector/index.ts`
- **Issue**: Ring buffer caps at 1000 events by count but never evicts by age. Stale events from hours/days ago persist alongside fresh ones if event volume is low.
- **Fix direction**: Add optional TTL-based eviction on query.

### M6. Missing Per-Route Error Boundaries
- **Files**: Individual page components under `src/app/`
- **Issue**: Only root `error.tsx` exists. A crash in any component (e.g., transcript rendering) takes down the entire page rather than just that section.
- **Fix direction**: Add `error.tsx` boundaries for key route segments (sessions/[key], cron, activity).

### M7. Stale Closure Risk in Event Listener
- **File**: `src/lib/gateway/client.ts`
- **Issue**: Event listeners registered on the WebSocket capture `this` context at registration time. If the client is reconnected or the singleton is replaced, old listeners may fire against stale state.
- **Fix direction**: Ensure listeners are properly cleaned up on reconnect/dispose.

### M8. Session Metadata — Unsafe Property Access
- **File**: `src/app/sessions/[key]/page.tsx:103-111`
- **Issue**: `resolvedSession.label as string` and similar casts on a `Record<string, unknown>` — if these properties don't exist, the cast to string produces `undefined` silently rather than a type error.
- **Fix direction**: Use optional chaining with proper typing, or define a Session interface.

### M9. System Page Components — Missing Loading/Error States
- **Files**: `src/components/system/gateway-diagnostics.tsx`, `src/components/system/models-table.tsx`, `src/components/system/config-viewer.tsx`
- **Issue**: Some system page components may not handle loading and error states consistently, showing raw undefined or empty content briefly.
- **Fix direction**: Add consistent skeleton/error handling matching the pattern in other components.

### M10. Aggressive Polling Interval
- **File**: `src/lib/trpc/react.tsx`
- **Issue**: Global 5-second `refetchInterval` on ALL queries. This is unnecessarily aggressive for relatively static data (config, models, agent list) and creates constant network traffic.
- **Fix direction**: Use per-query refetch intervals — fast (5s) for health/sessions/activity, slow (30-60s) for config/models/agents.

### M11. Event Card Payload Truncation
- **File**: `src/components/activity/event-card.tsx` (if exists)
- **Issue**: Event payloads may be truncated without indication, or displayed raw without formatting.
- **Fix direction**: Add expandable payload view with truncation indicator.

### M12. Gateway Offline Check Not Synchronized
- **Files**: `src/components/layout/offline-banner.tsx`, `src/components/sessions/controls-bar.tsx`, `src/components/cron/status-grid.tsx`
- **Issue**: Three separate components independently query `system.health` to determine offline status. They may briefly disagree due to cache timing.
- **Fix direction**: Consider a shared context/hook for gateway connection status.

---

## LOW Issues

### L1. Hardcoded Pagination Limits
- **Files**: Various list components
- **Issue**: Session list, cron runs, and activity feed use hardcoded limits without infinite scroll or "load more" pagination.
- **Fix direction**: Add cursor-based pagination or "load more" button for long lists.

### L2. Session Fetch Limit
- **File**: `src/server/routers/sessions.ts` (usage procedure)
- **Issue**: Usage computation fetches up to 10,000 sessions for aggregation — this could be slow with large session counts and blocks the server thread.
- **Fix direction**: Consider server-side aggregation or streaming.

### L3. Missing ARIA Labels
- **Files**: Various interactive components
- **Issue**: Toggle switches, icon-only buttons (Play, Abort), and filter dropdowns lack proper ARIA labels for screen readers.
- **Fix direction**: Add `aria-label` to all interactive elements without visible text.

### L4. No Favicon or Page Titles
- **File**: `src/app/layout.tsx`
- **Issue**: Pages may not have distinct titles for browser tabs. No custom favicon for the dashboard.
- **Fix direction**: Add metadata with per-page titles and a favicon.

### L5. Console Error Logging Inconsistency
- **Files**: Various mutation handlers
- **Issue**: Some `onError` handlers use `console.error("[claw-dash]...")` while others silently swallow. No consistent logging pattern.
- **Fix direction**: Establish a consistent error logging utility.

### L6. Skeleton Component Size Mismatches
- **File**: `src/components/ui/skeleton-rows.tsx`
- **Issue**: Skeleton placeholders may not match the actual rendered component dimensions, causing layout shift when data loads.
- **Fix direction**: Match skeleton dimensions to actual content layout.

### L7. SystemGraph — No Empty State
- **File**: `src/components/topology/system-graph.tsx`
- **Issue**: If agents array is empty, the graph section is hidden entirely on the home page rather than showing an informative empty state.
- **Fix direction**: Show a "No agents configured" message in the topology section.

### L8. Dark Mode Only — No Theme Toggle
- **Files**: Global styles, layout
- **Issue**: Dashboard is dark-mode only with hardcoded zinc/dark colors. No light mode or system preference detection.
- **Fix direction**: Low priority — dark mode is appropriate for ops dashboards. Consider adding toggle only if requested.

---

## Architecture & Code Quality Observations

### AQ1. Type Safety Gap — Gateway Response Types
- The gateway client returns `unknown` for all RPC calls. Every consumer must cast responses, leading to duplicated unsafe type assertions throughout the codebase. A typed response layer (generic `call<T>()` or per-method typed wrappers) would eliminate an entire class of bugs.

### AQ2. No Shared Session/Agent/CronJob Types
- Entity types are redefined inline in each component that uses them (e.g., `CronJob` interface in both `status-grid.tsx` and `cron/page.tsx`). A shared `types/` directory with canonical entity interfaces would reduce duplication and drift.

### AQ3. Data Shape Normalization Layer Missing
- Gateway responses have inconsistent wrapping (`{ jobs: [...] }`, `{ sessions: [...] }`, `{ previews: [...] }`, bare arrays). Each consumer handles this independently. A normalization layer in the tRPC routers or a utility module would centralize this.

### AQ4. No Integration Tests
- Zero test files exist. While acceptable for an MVP, the data shape mismatches discovered during e2e verification demonstrate the value of at least integration tests for tRPC routers against mock gateway responses.

---

## Summary Statistics

| Category | Count |
|----------|-------|
| CRITICAL | 4 |
| HIGH | 8 |
| MEDIUM | 12 |
| LOW | 8 |
| Architecture Notes | 4 |
| **Total Findings** | **36** |

---

## Recommended Fix Priority

**Phase 1 — Security & Stability (CRITICAL)**
Fix C1-C4 first. These are crashes and security issues.

**Phase 2 — Core Functionality (HIGH)**
Fix H1-H8. These restore the dashboard's primary value proposition (session management, navigation, type safety).

**Phase 3 — Polish & Correctness (MEDIUM)**
Fix M1-M12. These improve reliability and UX.

**Phase 4 — Nice to Have (LOW)**
Address L1-L8 as time permits.

**Phase 5 — Architecture Improvements (AQ)**
Implement AQ1-AQ4 to reduce future bug surface area.

---

*This audit is identification-only. No fixes have been applied or planned. The user will decide which items to address and in what order before entering the fix/optimization lifecycle.*
