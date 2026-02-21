# Claw Dash Audit Fixes Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix all 32 verified findings from the consolidated audit — 6 critical, 9 high, 12 medium, 5 low.

**Architecture:** Fixes are organized in dependency order. Phase 1 establishes shared types, utilities, and gateway hardening that later phases depend on. Phases 2-5 address findings by severity. Each task is a single commit.

**Tech Stack:** Next.js (App Router), tRPC v11, TanStack Query, Zod, shadcn/ui, Tailwind CSS, ws (WebSocket)

**Source:** `specs/001-claw-dash-mvp/audit/consolidated-audit.md`

**Post-Review Corrections (2026-02-21):** Plan reviewed by 3 parallel agents (Context7 docs, Tavily best practices, Clawdbot platform docs). The following corrections were applied:

| # | Task | Correction | Source |
|---|------|-----------|--------|
| 1 | T8 | idempotencyKey must be generated at UI layer (once per user action), not per-call in gateway client | Tavily |
| 2 | T16 | Field name: `key: sessionKey` not `sessionKey` (Zod schema expects `key`) | Context7 + Clawdbot |
| 3 | T16 | Thinking levels: `"low"`/`"high"` not `"concise"`/`"verbose"` (not valid gateway values) | Clawdbot docs |
| 4 | T15 | Capability check: `hasMethod("cron.update")` not `"cron.toggle"` (not a gateway method) | Clawdbot docs |
| 5 | T9 | Replaced manual HTML escaping with `react-syntax-highlighter` (industry best practice) | Tavily |
| 6 | T10-12 | Added `<Suspense>` boundaries around `useSearchParams()` consumers (Next.js requirement) | Tavily |
| 7 | T10 | Use `usePathname()` instead of hardcoded route string | Context7 |
| 8 | T23 | Prefer `job.schedule.tz` over browser timezone when available | Clawdbot docs |
| 9 | T5 | Added 10-20% jitter to reconnect backoff to prevent thundering herd | Tavily |
| 10 | T4 | Added `refetchInterval: 5000` to health hook upfront (removes coupling with T21) | Context7 |

---

## Phase 1: Foundation (Types, Utilities, Gateway Hardening)

These changes eliminate entire classes of bugs and are prerequisites for later fixes.

---

### Task 1: Create shared entity types

Addresses: M12, AQ1, AQ2

**Files:**
- Create: `src/types/gateway.ts`

**Step 1: Create the shared types file**

```typescript
// src/types/gateway.ts

// --- Message content normalization ---
export interface ContentBlock {
  type: string;
  text?: string;
}

export type MessageContent = string | ContentBlock[] | Record<string, unknown>;

export interface ChatMessage {
  role: string;
  content?: MessageContent;
  text?: string;
  ts?: number;
}

// --- Agent ---
export interface Agent {
  id: string;
  name?: string;
  emoji?: string;
  model?: string;
  workspace?: string;
}

// --- Session ---
export interface SessionRow {
  key: string;
  kind: string;
  label?: string;
  displayName?: string;
  derivedTitle?: string;
  lastMessagePreview?: string;
  channel?: string;
  subject?: string;
  chatType?: string;
  origin?: SessionOrigin;
  updatedAt: number | null;
  sessionId?: string;
  spawnedBy?: string;
  spawnDepth?: number;
  thinkingLevel?: string;
  modelProvider?: string;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  contextTokens?: number;
}

export interface SessionOrigin {
  label?: string;
  provider?: string;
  surface?: string;
  chatType?: string;
  from?: string;
  to?: string;
}

// --- Cron ---
export interface CronSchedule {
  kind: string;
  expr?: string;
  everyMs?: number;
  at?: string;
}

export interface CronJobState {
  lastStatus?: string | null;
  lastRunAtMs?: number;
  lastDurationMs?: number;
  nextRunAtMs?: number;
  consecutiveErrors?: number;
}

export interface CronJob {
  id: string;
  name: string;
  agentId: string;
  enabled: boolean;
  schedule: CronSchedule;
  state: CronJobState;
}

// --- Channel ---
export interface Channel {
  name: string;
  connected: boolean;
  agentId?: string;
}
```

**Step 2: Commit**

```bash
git add src/types/gateway.ts
git commit -m "feat: add shared gateway entity types"
```

---

### Task 2: Create data shape unwrap utilities

Addresses: M1, AQ3, H4

**Files:**
- Create: `src/lib/gateway/unwrap.ts`

**Step 1: Create the unwrap utility**

```typescript
// src/lib/gateway/unwrap.ts
import type { CronJob, SessionRow } from "@/types/gateway";

/**
 * Gateway responses wrap arrays inconsistently.
 * These utilities normalize to plain arrays.
 */

export function unwrapCronJobs(data: unknown): CronJob[] {
  if (!data) return [];
  if (Array.isArray(data)) return data as CronJob[];
  const obj = data as Record<string, unknown>;
  if (Array.isArray(obj.jobs)) return obj.jobs as CronJob[];
  return [];
}

export function unwrapSessions(data: unknown): SessionRow[] {
  if (!data) return [];
  if (Array.isArray(data)) return data as SessionRow[];
  const obj = data as Record<string, unknown>;
  if (Array.isArray(obj.sessions)) return obj.sessions as SessionRow[];
  return [];
}

export function unwrapChannels(
  data: unknown
): Record<string, unknown> {
  if (!data) return {};
  const obj = data as Record<string, unknown>;
  // channels.status returns { channels: {...}, channelOrder: [...] }
  if (obj.channels && typeof obj.channels === "object" && !Array.isArray(obj.channels)) {
    return obj.channels as Record<string, unknown>;
  }
  return obj;
}

export function unwrapMessages(
  data: unknown
): Array<{ role: string; content?: unknown; text?: string; ts?: number }> {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  const obj = data as Record<string, unknown>;
  if (Array.isArray(obj.messages)) return obj.messages;
  return [];
}
```

**Step 2: Commit**

```bash
git add src/lib/gateway/unwrap.ts
git commit -m "feat: add gateway response unwrap utilities"
```

---

### Task 3: Create message content normalizer

Addresses: C1 (transcript crash)

**Files:**
- Create: `src/lib/normalize-content.ts`

**Step 1: Create the normalizer**

```typescript
// src/lib/normalize-content.ts

/**
 * Normalize message content from gateway.
 * Handles: string, array of blocks [{type:"text", text:"..."}], objects, null/undefined.
 */
export function normalizeContent(content: unknown): string {
  if (content == null) return "";
  if (typeof content === "string") return content;

  if (Array.isArray(content)) {
    return content
      .map((block) => {
        if (typeof block === "string") return block;
        if (block && typeof block === "object" && "text" in block) {
          return String((block as { text: unknown }).text ?? "");
        }
        return JSON.stringify(block);
      })
      .join("\n");
  }

  if (typeof content === "object") {
    if ("text" in content) {
      return String((content as { text: unknown }).text ?? "");
    }
    return JSON.stringify(content, null, 2);
  }

  return String(content);
}
```

**Step 2: Commit**

```bash
git add src/lib/normalize-content.ts
git commit -m "feat: add message content normalizer for block arrays"
```

---

### Task 4: Create shared useGatewayHealth hook

Addresses: M10

**Files:**
- Create: `src/hooks/use-gateway-health.ts`

**Step 1: Create the hook**

```typescript
// src/hooks/use-gateway-health.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";

export function useGatewayHealth() {
  const trpc = useTRPC();
  const { data: health, isError } = useQuery({
    ...trpc.system.health.queryOptions(),
    refetchInterval: 5000,
  });

  const isOffline = isError || health?.connected === false;
  const methods: string[] = health?.methods ?? [];
  const events: string[] = health?.events ?? [];

  return {
    health,
    isOffline,
    methods,
    events,
    hasMethod: (m: string) => methods.includes(m),
    hasEvent: (e: string) => events.includes(e),
  };
}
```

**Step 2: Commit**

```bash
git add src/hooks/use-gateway-health.ts
git commit -m "feat: add shared useGatewayHealth hook"
```

---

### Task 5: Harden gateway client error handling

Addresses: C5, H8, M6, M2

**Files:**
- Modify: `src/lib/gateway/client.ts:115-186` (message handler, close handler, error handler)
- Modify: `src/lib/gateway/client.ts:346-356` (scheduleReconnect — add listener cleanup)
- Modify: `src/lib/gateway/index.ts:32-34` (silent catch)

**Step 1: Wrap JSON.parse in try/catch (C5)**

In `src/lib/gateway/client.ts`, replace the message handler opening:

```typescript
// OLD (line 115-116):
this.ws.on("message", (data) => {
  const frame = JSON.parse(data.toString());

// NEW:
this.ws.on("message", (data) => {
  let frame: Record<string, unknown>;
  try {
    frame = JSON.parse(data.toString());
  } catch (e) {
    console.error("[claw-dash] Malformed gateway frame, skipping:", (e as Error).message);
    return;
  }
```

**Step 2: Add rejectAllPending to error handler (H8)**

In `src/lib/gateway/client.ts`, replace the error handler:

```typescript
// OLD (lines 184-186):
this.ws.on("error", (err) => {
  this.emit("error", err);
});

// NEW:
this.ws.on("error", (err) => {
  this.rejectAllPending("WebSocket error");
  this.emit("error", err);
});
```

**Step 3: Clean up old WS listeners on reconnect + add jitter (M6)**

In `src/lib/gateway/client.ts`, in `scheduleReconnect()`, add listener cleanup before nulling ws and add 10-20% jitter to prevent thundering herd on reconnect:

```typescript
// OLD (lines 346-356):
private scheduleReconnect(): void {
  if (this.reconnectTimer) return;
  this.reconnectTimer = setTimeout(() => {
    this.reconnectTimer = null;
    this.ws = null;
    this.connect();
  }, this.backoffMs);

// NEW:
private scheduleReconnect(): void {
  if (this.reconnectTimer) return;
  // Add 10-20% jitter to prevent thundering herd
  const jitter = this.backoffMs * (0.1 + Math.random() * 0.1);
  const delay = this.backoffMs + jitter;
  this.reconnectTimer = setTimeout(() => {
    this.reconnectTimer = null;
    if (this.ws) {
      this.ws.removeAllListeners();
      this.ws = null;
    }
    this.connect();
  }, delay);
```

**Step 4: Log token resolution failure (M2)**

In `src/lib/gateway/index.ts`, replace the silent catch:

```typescript
// OLD (lines 32-34):
  } catch {
    /* fall through */
  }

// NEW:
  } catch (err) {
    console.warn("[claw-dash] Failed to read gateway token from ~/.openclaw/.env:", (err as Error).message);
  }
```

**Step 5: Commit**

```bash
git add src/lib/gateway/client.ts src/lib/gateway/index.ts
git commit -m "fix: harden gateway client — guarded JSON.parse, pending cleanup on error, listener cleanup on reconnect, token warning"
```

---

### Task 6: Fix production start path

Addresses: C2

**Files:**
- Modify: `package.json:8`

**Step 1: Fix the start script**

The custom server is `server.ts` (TypeScript). Production needs `tsx` or a compiled output. Since dev already uses `tsx server.ts`, use the same for production:

```json
// OLD:
"start": "NODE_ENV=production node server.js",

// NEW:
"start": "NODE_ENV=production tsx server.ts",
```

**Step 2: Verify**

Run: `npm run build` — should succeed.
Run: `npm run start` — should start on port 3939 without "Cannot find module" error. Ctrl-C after confirming startup.

**Step 3: Commit**

```bash
git add package.json
git commit -m "fix: production start script — use tsx for TypeScript server entry"
```

---

## Phase 2: Critical Fixes

---

### Task 7: Fix transcript crash on block-array messages

Addresses: C1

**Files:**
- Modify: `src/components/sessions/transcript.tsx:7-12,42,46`

**Step 1: Update transcript to use normalizer and stable keys**

Replace the full file content. Key changes:
- Import `normalizeContent` from `@/lib/normalize-content`
- Replace `const content = msg.content ?? msg.text ?? ""` with `const content = normalizeContent(msg.content) || normalizeContent(msg.text)`
- Replace `key={i}` with `key={\`${msg.role}-${msg.ts ?? i}-${i}\`}` (also addresses H4)

```typescript
// In the imports section, add:
import { normalizeContent } from "@/lib/normalize-content";

// Replace line 42:
// OLD:
const content = msg.content ?? msg.text ?? "";
// NEW:
const content = normalizeContent(msg.content) || normalizeContent(msg.text);

// Replace line 46:
// OLD:
key={i}
// NEW:
key={`${msg.role}-${msg.ts ?? i}-${i}`}
```

**Step 2: Commit**

```bash
git add src/components/sessions/transcript.tsx
git commit -m "fix: transcript handles block-array messages, uses stable React keys"
```

---

### Task 8: Fix session send — add idempotencyKey

Addresses: C3

**Files:**
- Modify: `src/lib/gateway/client.ts:290-296` (chatSend params)
- Modify: `src/server/routers/sessions.ts:108-118` (send procedure)
- Modify: `src/components/sessions/controls-bar.tsx:55` (handleSend)

**Step 1: Add idempotencyKey to gateway client**

```typescript
// OLD (client.ts lines 290-296):
async chatSend(params: {
  sessionKey: string;
  message: string;
  label?: string;
}) {
  return this.request("chat.send", params);
}

// NEW:
async chatSend(params: {
  sessionKey: string;
  message: string;
  label?: string;
  idempotencyKey: string;
}) {
  return this.request("chat.send", params);
}
```

Note: The key is NOT generated here. It must be generated once per user action at the UI layer (component) and passed through the entire call chain. This ensures retries reuse the same key, providing actual idempotency protection.

**Step 2: Add idempotencyKey to tRPC router input**

```typescript
// OLD (sessions.ts lines 108-114):
send: publicProcedure
  .input(
    z.object({
      sessionKey: z.string(),
      message: z.string(),
      label: z.string().optional(),
    })
  )

// NEW:
send: publicProcedure
  .input(
    z.object({
      sessionKey: z.string(),
      message: z.string(),
      label: z.string().optional(),
      idempotencyKey: z.string(),
    })
  )
```

**Step 3: Generate idempotencyKey at the UI layer**

In `src/components/sessions/controls-bar.tsx`, update the send handler to generate the key once per user action:

```typescript
// In handleSend:
const handleSend = () => {
  if (!draft.trim()) return;
  const idempotencyKey = crypto.randomUUID();
  sendMutation.mutate({
    sessionKey,
    message: draft.trim(),
    idempotencyKey,
  });
  setDraft("");
};
```

Also update `src/components/sessions/new-session-dialog.tsx` (Task 19) similarly:

```typescript
const handleCreate = () => {
  if (!message.trim() || !agentId) return;
  const sessionKey = `agent:${agentId}:${Date.now()}`;
  const idempotencyKey = crypto.randomUUID();
  sendMutation.mutate({
    sessionKey,
    message: message.trim(),
    idempotencyKey,
  });
};
```

**Step 4: Commit**

```bash
git add src/lib/gateway/client.ts src/server/routers/sessions.ts src/components/sessions/controls-bar.tsx
git commit -m "fix: session send includes idempotencyKey generated at UI layer for proper retry safety"
```

---

### Task 9: Fix XSS in ConfigViewer

Addresses: C4

**Files:**
- Modify: `src/components/system/config-viewer.tsx:7-63`

**Step 1: Install react-syntax-highlighter**

Manual HTML escaping with `dangerouslySetInnerHTML` is fragile and not industry-recommended (OWASP, StackHawk). Instead, replace the custom syntax highlighter with `react-syntax-highlighter`, which renders React elements directly and eliminates the XSS vector entirely.

```bash
npm install react-syntax-highlighter
npm install -D @types/react-syntax-highlighter
```

**Step 2: Replace ConfigViewer with safe rendering**

Remove the `syntaxHighlight()` function and `dangerouslySetInnerHTML` entirely. Replace the component:

```typescript
"use client";

import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";

export function ConfigViewer() {
  const trpc = useTRPC();
  const { data, isLoading, isError } = useQuery(
    trpc.system.config.queryOptions()
  );

  if (isLoading) return <div className="text-sm text-zinc-500">Loading config...</div>;
  if (isError) return <div className="text-sm text-red-400">Failed to load config</div>;

  const json = JSON.stringify(data, null, 2);

  return (
    <div className="overflow-auto rounded-lg border border-zinc-800 bg-zinc-950">
      <SyntaxHighlighter
        language="json"
        style={vscDarkPlus}
        customStyle={{
          margin: 0,
          padding: "1rem",
          background: "transparent",
          fontSize: "0.8125rem",
        }}
      >
        {json}
      </SyntaxHighlighter>
    </div>
  );
}
```

**Step 3: Commit**

```bash
git add src/components/system/config-viewer.tsx package.json package-lock.json
git commit -m "fix: replace dangerouslySetInnerHTML with react-syntax-highlighter (XSS)"
```

---

### Task 10: Fix activity stream filters — URL persistence

Addresses: C6

**Files:**
- Modify: `src/app/activity/page.tsx`

**Step 1: Replace useState with useSearchParams-backed state**

Important: Next.js App Router requires `useSearchParams()` consumers to be wrapped in a `<Suspense>` boundary. Without it, the entire page falls back to client-side rendering and build warnings are emitted. We extract the page content into a child component and wrap it.

Also use `usePathname()` instead of hardcoding the route path for maintainability.

```typescript
// Replace the full file:
"use client";

import { Suspense, useCallback } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { Filters, type FilterState } from "@/components/activity/filters";
import { EventFeed } from "@/components/activity/event-feed";
import { QueryError } from "@/components/ui/query-error";
import { SkeletonRows } from "@/components/ui/skeleton-rows";

function filtersFromParams(params: URLSearchParams): FilterState {
  return {
    showAll: params.get("showAll") === "true",
    agentId: params.get("agentId") ?? "",
    eventType: params.get("eventType") ?? "",
    severity: params.get("severity") ?? "",
  };
}

function ActivityPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = filtersFromParams(searchParams);

  const setFilters = useCallback(
    (next: FilterState) => {
      const params = new URLSearchParams();
      if (next.showAll) params.set("showAll", "true");
      if (next.agentId) params.set("agentId", next.agentId);
      if (next.eventType) params.set("eventType", next.eventType);
      if (next.severity) params.set("severity", next.severity);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    },
    [router, pathname]
  );

  const trpc = useTRPC();
  const { data: agentsData } = useQuery(trpc.agents.list.queryOptions());
  const agentIds = (agentsData?.agents ?? []).map((a: { id: string }) => a.id);

  const {
    data: activityData,
    isError,
    error,
    refetch,
  } = useQuery(
    trpc.system.activity.queryOptions({ showAll: true, limit: 1 })
  );
  const eventTypes = activityData?.meta.eventTypes ?? [];

  return (
    <>
      {isError ? (
        <QueryError
          error={error}
          label="activity stream"
          onRetry={() => refetch()}
        />
      ) : (
        <>
          <Filters
            filters={filters}
            onChange={setFilters}
            agentIds={agentIds}
            eventTypes={eventTypes}
          />
          <EventFeed filters={filters} />
        </>
      )}
    </>
  );
}

export default function ActivityPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold text-zinc-50">Activity Stream</h1>
        <p className="text-sm text-zinc-500">
          Real-time gateway events across all agents
        </p>
      </div>
      <Suspense fallback={<SkeletonRows count={6} />}>
        <ActivityPageContent />
      </Suspense>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add src/app/activity/page.tsx
git commit -m "fix: activity filters persist in URL search params"
```

---

## Phase 3: High-Priority Fixes

---

### Task 11: Sessions page — read URL agent filter + pass to SessionList

Addresses: H3, H5 (sessions side)

**Files:**
- Modify: `src/app/sessions/page.tsx`
- Modify: `src/components/sessions/session-list.tsx:49-53,73-76`

**Step 1: Update SessionList to accept initialAgentFilter prop**

In `src/components/sessions/session-list.tsx`, add the prop and use it:

```typescript
// Update the interface (around line 49-53):
interface SessionListProps {
  sessions: SessionRow[];
  agents: Agent[];
  isLoading?: boolean;
  initialAgentFilter?: string;
}

// Update the component signature and state (around line 73-76):
export function SessionList({ sessions, agents, isLoading, initialAgentFilter }: SessionListProps) {
  const [agentFilter, setAgentFilter] = useState<string>(initialAgentFilter ?? "all");
```

**Step 2: Update sessions page to read URL params**

Replace `src/app/sessions/page.tsx`. Must wrap `useSearchParams()` in a `<Suspense>` boundary per Next.js App Router requirements:

```typescript
"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { SessionList } from "@/components/sessions/session-list";
import { QueryError } from "@/components/ui/query-error";
import { SkeletonRows } from "@/components/ui/skeleton-rows";
import { unwrapSessions } from "@/lib/gateway/unwrap";

function SessionsPageContent() {
  const searchParams = useSearchParams();
  const initialAgent = searchParams.get("agent") ?? undefined;
  const trpc = useTRPC();

  const {
    data: sessionsData,
    isLoading: sessionsLoading,
    isError,
    error,
    refetch,
  } = useQuery(
    trpc.sessions.list.queryOptions({
      includeDerivedTitles: true,
      includeLastMessage: true,
    })
  );

  const { data: agentsData } = useQuery(trpc.agents.list.queryOptions());

  const sessions = unwrapSessions(sessionsData);
  const agents = agentsData?.agents ?? [];

  return (
    <>
      {isError ? (
        <QueryError error={error} label="sessions" onRetry={() => refetch()} />
      ) : (
        <SessionList
          sessions={sessions as never[]}
          agents={agents}
          isLoading={sessionsLoading}
          initialAgentFilter={initialAgent}
        />
      )}
    </>
  );
}

export default function SessionsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-zinc-50">Sessions</h1>
          <p className="text-sm text-zinc-500">
            All sessions across all agents
          </p>
        </div>
      </div>
      <Suspense fallback={<SkeletonRows count={8} />}>
        <SessionsPageContent />
      </Suspense>
    </div>
  );
}
```

**Step 3: Commit**

```bash
git add src/app/sessions/page.tsx src/components/sessions/session-list.tsx
git commit -m "fix: sessions page reads ?agent= URL param and passes to SessionList"
```

---

### Task 12: Cron page — read URL job param + auto-select

Addresses: H5 (cron side)

**Files:**
- Modify: `src/app/cron/page.tsx`

**Step 1: Read ?job= param and initialize selectedJobId**

In `src/app/cron/page.tsx`, add `useSearchParams` and use it for initial state. The component using `useSearchParams()` must be wrapped in a `<Suspense>` boundary:

```typescript
// Add imports:
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

// Extract existing page content into a CronPageContent function.
// Inside CronPageContent, replace the state initialization (line 20):
// OLD:
const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

// NEW:
const searchParams = useSearchParams();
const [selectedJobId, setSelectedJobId] = useState<string | null>(
  searchParams.get("job")
);

// Wrap in the default export:
export default function CronPage() {
  return (
    <Suspense fallback={<SkeletonRows count={6} />}>
      <CronPageContent />
    </Suspense>
  );
}
```

Also replace the cron data unwrapping with the shared utility:

```typescript
// Add import:
import { unwrapCronJobs } from "@/lib/gateway/unwrap";

// Replace lines 28-29:
// OLD:
const jobs = ((cronData as { jobs?: CronJob[] })?.jobs ??
  (Array.isArray(cronData) ? cronData : [])) as CronJob[];

// NEW:
const jobs = unwrapCronJobs(cronData);
```

**Step 2: Commit**

```bash
git add src/app/cron/page.tsx
git commit -m "fix: cron page reads ?job= URL param, uses shared unwrap utility"
```

---

### Task 13: Fix command palette cron data shape

Addresses: H4

**Files:**
- Modify: `src/components/command-palette.tsx:56-60`

**Step 1: Use unwrapCronJobs**

```typescript
// Add import at top:
import { unwrapCronJobs } from "@/lib/gateway/unwrap";

// Replace lines 56-60:
// OLD:
const cronJobs = (cronData ?? []) as Array<{
  id: string;
  name: string;
  agentId: string;
}>;

// NEW:
const cronJobs = unwrapCronJobs(cronData);
```

**Step 2: Commit**

```bash
git add src/components/command-palette.tsx
git commit -m "fix: command palette unwraps cron data from {jobs:[...]} shape"
```

---

### Task 14: Replace duplicated cron/channel unwrapping in remaining consumers

Addresses: M1 (remaining instances after Tasks 11-13)

**Files:**
- Modify: `src/app/page.tsx:31-40` (home page cron + channels unwrapping)
- Modify: `src/components/cron/status-grid.tsx:98-100`

**Step 1: Update home page**

In `src/app/page.tsx`, add imports and replace inline unwrapping:

```typescript
// Add import:
import { unwrapCronJobs, unwrapChannels } from "@/lib/gateway/unwrap";

// Replace cron unwrapping (lines 31-40):
// OLD:
const cronJobs = (
  (cronData as { jobs?: unknown[] })?.jobs ??
  (Array.isArray(cronData) ? cronData : [])
) as Array<{...}>;

// NEW:
const cronJobs = unwrapCronJobs(cronData);

// Replace channels extraction (lines 56-70):
// OLD:
const channels = useMemo(() => {
  if (!channelsData) return [];
  const raw = channelsData as unknown as Record<string, unknown>;
  const channelMap =
    (raw.channels as Record<string, unknown> | undefined) ?? raw;
  return Object.entries(channelMap).map(([name, val]) => ({...}));
}, [channelsData]);

// NEW:
const channels = useMemo(() => {
  if (!channelsData) return [];
  const channelMap = unwrapChannels(channelsData);
  return Object.entries(channelMap).map(([name, val]) => ({
    name,
    connected:
      (val as { running?: boolean })?.running ??
      (val as { configured?: boolean })?.configured ??
      false,
    agentId: (val as { agentId?: string })?.agentId,
  }));
}, [channelsData]);
```

**Step 2: Update status-grid**

In `src/components/cron/status-grid.tsx`, replace lines 98-100:

```typescript
// Add import:
import { unwrapCronJobs } from "@/lib/gateway/unwrap";

// Replace lines 98-100:
// OLD:
const jobs = ((cronData as { jobs?: CronJob[] })?.jobs ??
  (Array.isArray(cronData) ? cronData : undefined)) as CronJob[] | undefined;

// NEW:
const jobs = unwrapCronJobs(cronData) as CronJob[] | undefined;
```

Remove the local `CronJob` interface from `status-grid.tsx` (lines 17-30) and import from shared types:

```typescript
import type { CronJob } from "@/types/gateway";
```

Do the same for `src/app/cron/page.tsx` — remove local `CronJob` interface (lines 11-17) and import from shared types.

**Step 3: Commit**

```bash
git add src/app/page.tsx src/components/cron/status-grid.tsx src/app/cron/page.tsx
git commit -m "refactor: replace all inline data unwrapping with shared utilities"
```

---

### Task 15: Add capability-aware mutation gating to cron status-grid

Addresses: H7

**Files:**
- Modify: `src/components/cron/status-grid.tsx:102-103,251,280`

**Step 1: Replace inline health query with shared hook**

```typescript
// Replace import/usage:
// OLD:
const { data: health } = useQuery(trpc.system.health.queryOptions());
const isOffline = health?.connected === false;

// NEW:
import { useGatewayHealth } from "@/hooks/use-gateway-health";
// ... inside the component:
const { isOffline, hasMethod } = useGatewayHealth();
const canToggle = !isOffline && hasMethod("cron.update");
const canRun = !isOffline && hasMethod("cron.run");
```

**Step 2: Use canToggle/canRun for button disabled state**

```typescript
// Toggle button (around line 251):
// OLD:
disabled={isOffline}
// NEW:
disabled={!canToggle}

// Also add aria-label:
aria-label={job.enabled ? `Disable ${job.name}` : `Enable ${job.name}`}

// Run button (around line 280):
// OLD:
disabled={runMutation.isPending || isOffline}
// NEW:
disabled={runMutation.isPending || !canRun}
```

**Step 3: Commit**

```bash
git add src/components/cron/status-grid.tsx
git commit -m "fix: cron mutation buttons gated by method capability, not just offline"
```

---

### Task 16: Add session patch controls

Addresses: H2

**Files:**
- Modify: `src/components/sessions/controls-bar.tsx`

**Step 1: Replace useGatewayHealth usage and add patch controls**

Replace the inline health query with the shared hook, then render patch controls when `canPatch` is true:

```typescript
// Replace the health query (lines 20-27) with:
import { useGatewayHealth } from "@/hooks/use-gateway-health";
// ... inside component:
const { isOffline, hasMethod } = useGatewayHealth();
const canSend = !isOffline && hasMethod("chat.send");
const canAbort = !isOffline && hasMethod("chat.abort");
const canPatch = !isOffline && hasMethod("sessions.patch");
```

Add a patch mutation and model/thinking controls between the Send and Abort buttons:

```typescript
// After the abortMutation definition, add:
const patchMutation = useMutation(
  trpc.sessions.patch.mutationOptions({
    onSuccess: () => {
      setMutationError(null);
      queryClient.invalidateQueries({ queryKey: trpc.sessions.list.queryKey() });
    },
    onError: (err) => {
      setMutationError(err.message ?? "Failed to update session");
    },
  })
);
```

Between the Send button and Abort button in the JSX, add patch controls:

```typescript
{/* Session config controls */}
{canPatch && (
  <div className="flex items-center gap-1 border-l border-zinc-700 pl-2">
    <GatedButton
      onClick={() =>
        patchMutation.mutate({
          key: sessionKey,
          thinkingLevel: "low",
        })
      }
      disabled={patchMutation.isPending}
      available={canPatch}
      label="Low Thinking"
      unavailableReason="sessions.patch not available"
    />
    <GatedButton
      onClick={() =>
        patchMutation.mutate({
          key: sessionKey,
          thinkingLevel: "high",
        })
      }
      disabled={patchMutation.isPending}
      available={canPatch}
      label="High Thinking"
      unavailableReason="sessions.patch not available"
    />
  </div>
)}
```

**Step 2: Commit**

```bash
git add src/components/sessions/controls-bar.tsx
git commit -m "feat: add session patch controls (thinking level) when capability available"
```

---

### Task 17: Add agents.files procedure

Addresses: H6

**Files:**
- Modify: `src/server/routers/agents.ts`
- Modify: `src/lib/gateway/client.ts` (add agentFiles method if missing)

**Step 1: Add agentFiles to gateway client**

In `src/lib/gateway/client.ts`, after the `skillsStatus` method, add:

```typescript
async agentFiles(params: { agentId: string }) {
  return this.request("agents.files", params);
}
```

**Step 2: Add files procedure to agents router**

```typescript
// In src/server/routers/agents.ts, add after skills:
files: publicProcedure
  .input(z.object({ agentId: z.string() }))
  .query(async ({ ctx, input }) => {
    if (!ctx.gateway.hasMethod("agents.files")) {
      return { files: [] };
    }
    return ctx.gateway.agentFiles(input);
  }),
```

**Step 3: Commit**

```bash
git add src/server/routers/agents.ts src/lib/gateway/client.ts
git commit -m "feat: add agents.files procedure with capability check"
```

---

### Task 18: Fix session detail page — use shared types and unwrap

Addresses: H9

**Files:**
- Modify: `src/app/sessions/[key]/page.tsx`

**Step 1: Replace unsafe casts with shared utilities**

Replace the data access section with typed unwrapping:

```typescript
// Add imports:
import { unwrapSessions, unwrapMessages } from "@/lib/gateway/unwrap";
import type { SessionRow } from "@/types/gateway";

// Replace lines 45-51:
// OLD:
const allSessions =
  (listData as { sessions?: Record<string, unknown>[] })?.sessions ?? [];
const session = allSessions.find(
  (s) => (s.key as string) === sessionKey
) as Record<string, unknown> | undefined;
const messages = (
  (historyData as { messages?: Message[] })?.messages ?? []
) as Message[];

// NEW:
const allSessions = unwrapSessions(listData);
const session = allSessions.find((s) => s.key === sessionKey);
const messages = unwrapMessages(historyData);

// Replace lines 102-110:
// OLD:
const resolvedSession = (session ?? { key: sessionKey }) as Record<string, unknown>;
const title =
  (resolvedSession.label as string) ??
  (resolvedSession.derivedTitle as string) ??
  (resolvedSession.displayName as string) ??
  sessionKey;

// NEW:
const title = session?.label ?? session?.derivedTitle ?? session?.displayName ?? sessionKey;
```

Also update the SessionWorkspace call to pass typed session:

```typescript
// OLD (line 122):
session={resolvedSession as never}

// NEW:
session={(session ?? { key: sessionKey }) as never}
```

**Step 2: Commit**

```bash
git add src/app/sessions/[key]/page.tsx
git commit -m "fix: session detail page uses shared unwrap utilities, eliminates unsafe casts"
```

---

### Task 19: Add "New Session" dialog

Addresses: H1

**Files:**
- Create: `src/components/sessions/new-session-dialog.tsx`
- Modify: `src/app/sessions/page.tsx` (add button to trigger dialog)
- Modify: `src/server/routers/sessions.ts` (add create procedure if gateway supports it)

**Step 1: Check if gateway has a session creation method**

The gateway's `chat.send` with a new `sessionKey` effectively creates a session. The approach: let the user pick an agent and type an initial message, generate a session key, and call `chat.send`.

**Step 2: Create the dialog component**

```typescript
// src/components/sessions/new-session-dialog.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/react";
import { useGatewayHealth } from "@/hooks/use-gateway-health";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus } from "lucide-react";

export function NewSessionDialog() {
  const [open, setOpen] = useState(false);
  const [agentId, setAgentId] = useState("");
  const [message, setMessage] = useState("");
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { isOffline, hasMethod } = useGatewayHealth();

  const { data: agentsData } = useQuery(trpc.agents.list.queryOptions());
  const agents = agentsData?.agents ?? [];

  const canSend = !isOffline && hasMethod("chat.send");

  const sendMutation = useMutation(
    trpc.sessions.send.mutationOptions({
      onSuccess: (_data, variables) => {
        queryClient.invalidateQueries({ queryKey: trpc.sessions.list.queryKey() });
        setOpen(false);
        setMessage("");
        router.push(`/sessions/${encodeURIComponent(variables.sessionKey)}`);
      },
    })
  );

  const handleCreate = () => {
    if (!message.trim() || !agentId) return;
    const sessionKey = `agent:${agentId}:${Date.now()}`;
    const idempotencyKey = crypto.randomUUID();
    sendMutation.mutate({
      sessionKey,
      message: message.trim(),
      idempotencyKey,
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={!canSend}
          className="border-zinc-700 text-zinc-300 hover:bg-zinc-800"
        >
          <Plus className="mr-1 h-4 w-4" />
          New Session
        </Button>
      </DialogTrigger>
      <DialogContent className="border-zinc-800 bg-zinc-900">
        <DialogHeader>
          <DialogTitle className="text-zinc-100">New Session</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 pt-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Agent
            </label>
            <select
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-200"
            >
              <option value="">Select an agent...</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.emoji ? `${a.emoji} ` : ""}{a.name ?? a.id}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Message
            </label>
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              placeholder="Type your first message..."
              className="bg-zinc-900 border-zinc-700 text-zinc-200"
            />
          </div>
          <Button
            onClick={handleCreate}
            disabled={!message.trim() || !agentId || sendMutation.isPending}
            className="w-full"
          >
            {sendMutation.isPending ? "Creating..." : "Create Session"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

**Step 3: Add NewSessionDialog to sessions page**

In `src/app/sessions/page.tsx` (already updated in Task 11 with Suspense), add the dialog next to the page title in the outer `SessionsPage` component (outside the Suspense boundary so it renders immediately):

```typescript
// Add import:
import { NewSessionDialog } from "@/components/sessions/new-session-dialog";

// Update the header section in the outer SessionsPage component:
<div className="flex items-center justify-between">
  <div>
    <h1 className="text-lg font-semibold text-zinc-50">Sessions</h1>
    <p className="text-sm text-zinc-500">
      All sessions across all agents
    </p>
  </div>
  <NewSessionDialog />
</div>
```

**Step 4: Commit**

```bash
git add src/components/sessions/new-session-dialog.tsx src/app/sessions/page.tsx
git commit -m "feat: add New Session dialog with agent selection"
```

---

## Phase 4: Medium-Priority Fixes

---

### Task 20: Fix lint baseline

Addresses: M3

**Files:**
- Modify: `src/lib/gateway/__tests__/client.test.ts:35` (replace `any` with proper type)
- Modify: `scripts/gateway-probe.ts:202` (prefix unused `err` with `_`)
- Modify: `src/components/home/recent-alerts.tsx:4` (remove unused `Badge` import)
- Modify: `src/components/sessions/controls-bar.tsx:28` (`canPatch` is now used from Task 16)

**Step 1: Fix each lint issue**

- In `client.test.ts:35`: Replace `any` with `unknown` or the correct type
- In `gateway-probe.ts:202`: Rename `err` to `_err`
- In `recent-alerts.tsx:4`: Remove `Badge` from the import (or the entire import if it's the only thing)

**Step 2: Verify**

Run: `npm run lint`
Expected: 0 errors, 0 warnings

**Step 3: Commit**

```bash
git add src/lib/gateway/__tests__/client.test.ts scripts/gateway-probe.ts src/components/home/recent-alerts.tsx
git commit -m "fix: clean lint baseline — remove unused imports/vars, fix explicit any"
```

---

### Task 21: Per-query polling intervals

Addresses: M5

**Files:**
- Modify: `src/lib/trpc/react.tsx:20-23`

**Step 1: Remove global refetchInterval, let components opt-in**

```typescript
// OLD (lines 19-24):
defaultOptions: {
  queries: {
    refetchInterval: 5000,
    staleTime: 2000,
  },
},

// NEW:
defaultOptions: {
  queries: {
    staleTime: 5000,
  },
},
```

Then in components that need fast polling, add `refetchInterval` to their individual query options:

- `src/components/layout/offline-banner.tsx` — health: add `refetchInterval: 5000`
- `src/components/activity/event-feed.tsx` — activity: add `refetchInterval: 5000`
- `src/components/sessions/controls-bar.tsx` — health: handled by shared hook
- `src/hooks/use-gateway-health.ts` — add `refetchInterval: 5000` to the health query

For the health hook specifically:

```typescript
// In src/hooks/use-gateway-health.ts:
const { data: health, isError } = useQuery({
  ...trpc.system.health.queryOptions(),
  refetchInterval: 5000,
});
```

**Step 2: Commit**

```bash
git add src/lib/trpc/react.tsx src/hooks/use-gateway-health.ts src/components/layout/offline-banner.tsx src/components/activity/event-feed.tsx
git commit -m "perf: replace global 5s polling with per-query intervals"
```

---

### Task 22: Replace inline health queries with shared hook

Addresses: M10 (remaining instances)

**Files:**
- Modify: `src/components/layout/offline-banner.tsx`
- Modify: `src/components/layout/topbar.tsx` (if it queries health)

**Step 1: Update offline-banner to use shared hook**

```typescript
// Replace health query with:
import { useGatewayHealth } from "@/hooks/use-gateway-health";
// ... inside component:
const { isOffline } = useGatewayHealth();
```

Do the same for any other component still using inline `trpc.system.health.queryOptions()`.

**Step 2: Commit**

```bash
git add src/components/layout/offline-banner.tsx src/components/layout/topbar.tsx
git commit -m "refactor: replace inline health queries with shared useGatewayHealth hook"
```

---

### Task 23: Add timezone indicator to cron schedules

Addresses: M8

**Files:**
- Modify: `src/components/cron/status-grid.tsx:172-177`

**Step 1: Add timezone suffix to schedule display**

```typescript
// After the scheduleExpr computation (line 177), add:
// Prefer the job's configured timezone (from CronSchedule.tz), fall back to browser local
const tz = job.schedule.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

// Update the display (around line 213-215):
// OLD:
<code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-400">
  {scheduleExpr}
</code>

// NEW:
<code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-400">
  {scheduleExpr}
</code>
{job.schedule.kind === "cron" && (
  <span className="text-[10px] text-zinc-600">{tz}</span>
)}
```

**Step 2: Commit**

```bash
git add src/components/cron/status-grid.tsx
git commit -m "fix: show timezone next to cron schedule expressions"
```

---

### Task 24: Wire Recent Alerts to activity collector

Addresses: L1

**Files:**
- Modify: `src/components/home/recent-alerts.tsx`

**Step 1: Replace placeholder with real data**

```typescript
"use client";

import { useTRPC } from "@/lib/trpc/react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const severityBadge: Record<string, { className: string; label: string }> = {
  error: {
    className: "bg-red-500/15 text-red-400 border-red-500/25",
    label: "Error",
  },
  warning: {
    className: "bg-amber-500/15 text-amber-400 border-amber-500/25",
    label: "Warning",
  },
};

export function RecentAlerts() {
  const trpc = useTRPC();
  const { data } = useQuery({
    ...trpc.system.activity.queryOptions({
      showAll: false,
      severity: "error",
      limit: 10,
    }),
    refetchInterval: 10000,
  });

  const alerts = (data?.events ?? []).filter(
    (e: { severity: string }) => e.severity === "error" || e.severity === "warning"
  );

  return (
    <Card className="border-zinc-800 bg-zinc-900">
      <CardHeader>
        <CardTitle className="text-sm font-medium text-zinc-400">
          Recent Alerts
        </CardTitle>
      </CardHeader>
      <CardContent>
        {alerts.length === 0 ? (
          <p className="text-sm text-zinc-500">No recent alerts</p>
        ) : (
          <div className="flex flex-col gap-2">
            {alerts.slice(0, 5).map((alert: { event: string; severity: string; timestamp: number }, i: number) => {
              const badge = severityBadge[alert.severity] ?? severityBadge.warning;
              return (
                <div
                  key={`${alert.event}-${alert.timestamp}-${i}`}
                  className="flex items-center gap-2 text-xs"
                >
                  <Badge className={badge.className}>{badge.label}</Badge>
                  <span className="truncate text-zinc-300">{alert.event}</span>
                  <span className="ml-auto shrink-0 text-zinc-600">
                    {new Date(alert.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
```

**Step 2: Commit**

```bash
git add src/components/home/recent-alerts.tsx
git commit -m "feat: wire Recent Alerts to activity collector error/warning events"
```

---

### Task 25: Add toast notifications for mutations

Addresses: L2

**Files:**
- Modify: `src/components/cron/status-grid.tsx` (toggle/run onSuccess)
- Modify: `src/components/sessions/controls-bar.tsx` (send/abort onSuccess)

Note: Check if `sonner` or a toast library is already installed. If not, use a simple inline notification pattern that doesn't require new dependencies. The existing `mutationError` banner pattern in controls-bar can be adapted for success too.

**Step 1: Add success feedback to cron mutations**

In `status-grid.tsx`, add a brief visual feedback. Since adding a toast library may be out of scope, add a simple `successMessage` state pattern similar to the existing error pattern in controls-bar:

The simplest approach: the 5-second polling will show updated state. For now, just ensure the run button shows a brief "Triggered" state by using the mutation's `isSuccess` state:

```typescript
// In the Run button JSX, show checkmark briefly after success:
{runMutation.isSuccess && runMutation.variables?.id === job.id ? (
  <span className="text-emerald-400 text-xs">Triggered</span>
) : runMutation.isPending && runMutation.variables?.id === job.id ? (
  <Loader2 className="h-3.5 w-3.5 animate-spin" />
) : (
  <Play className="h-3.5 w-3.5" />
)}
```

**Step 2: Commit**

```bash
git add src/components/cron/status-grid.tsx
git commit -m "feat: show brief success feedback on cron run trigger"
```

---

### Task 26: Add ARIA labels to interactive elements

Addresses: L5

**Files:**
- Modify: `src/components/cron/status-grid.tsx` (toggle switch)

**Step 1: Already addressed in Task 15 — add remaining ARIA labels**

The toggle switch should already have `aria-label` from Task 15. Verify and add to Run button:

```typescript
// Run button — add aria-label:
<Button
  variant="ghost"
  size="xs"
  aria-label={`Run ${job.name} now`}
  ...
>
```

**Step 2: Commit**

```bash
git add src/components/cron/status-grid.tsx
git commit -m "a11y: add aria-labels to cron toggle and run buttons"
```

---

### Task 27: Add empty state to topology graph

Addresses: L3

**Files:**
- Modify: `src/app/page.tsx:92`

**Step 1: Show empty state instead of hiding section**

```typescript
// Replace lines 92-102:
// OLD:
{agents.length > 0 && (
  <section>
    <h2 ...>Topology</h2>
    <SystemGraph ... />
  </section>
)}

// NEW:
<section>
  <h2 className="mb-3 text-sm font-medium text-zinc-400">Topology</h2>
  {agents.length > 0 ? (
    <SystemGraph
      agents={agents}
      cronJobs={cronJobs}
      channels={channels}
      sessionCounts={sessionCounts}
    />
  ) : (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center text-sm text-zinc-500">
      No agents configured
    </div>
  )}
</section>
```

**Step 2: Commit**

```bash
git add src/app/page.tsx
git commit -m "ux: show empty state in topology section when no agents configured"
```

---

### Task 28: Final verification

**Step 1: Build check**

Run: `npm run build`
Expected: Build succeeds with no errors.

**Step 2: Lint check**

Run: `npm run lint`
Expected: 0 errors, 0 warnings.

**Step 3: Dev server smoke test**

Run: `npm run dev`
Verify these pages load without errors:
- `http://localhost:3939/` — Health cards, topology (or empty state), recent alerts (wired)
- `http://localhost:3939/sessions` — Session list with "New Session" button
- `http://localhost:3939/sessions?agent=main` — List pre-filtered to "main"
- `http://localhost:3939/cron` — Cron jobs with capability-gated buttons
- `http://localhost:3939/cron?job=<some-id>` — Auto-selected job
- `http://localhost:3939/activity` — Filters persist in URL
- `http://localhost:3939/system` — Config viewer (no XSS risk)

**Step 4: Production start check**

Run: `npm run start`
Expected: Server starts without "Cannot find module" error.

**Step 5: Commit any remaining cleanup**

```bash
git add -A
git commit -m "chore: final verification — build, lint, smoke test pass"
```

---

## Findings NOT addressed (deferred)

| ID | Finding | Reason |
|----|---------|--------|
| M4 | Session list missing Agent column | Partial issue — agent filtering works, column is cosmetic |
| M7 | Capability context not request-scoped | Architectural — requires tRPC context redesign |
| M9 | Event collector no max age eviction | Low impact — 1000-event cap is sufficient |
| M11 | Checklist overstates readiness | Process issue — resolved by completing these fixes |
| L4 | Hardcoded pagination limits | Feature work — not a bug |
| AQ4 | No integration tests | Should be separate test-writing effort |

---

## Task Summary

| Task | Addresses | Type |
|------|-----------|------|
| 1 | M12, AQ1, AQ2 | Foundation: shared types |
| 2 | M1, AQ3, H4 | Foundation: unwrap utilities |
| 3 | C1 | Foundation: content normalizer |
| 4 | M10 | Foundation: shared health hook |
| 5 | C5, H8, M6, M2 | Foundation: gateway hardening |
| 6 | C2 | Critical: production start |
| 7 | C1, H4 | Critical: transcript crash + keys |
| 8 | C3 | Critical: session send idempotencyKey |
| 9 | C4 | Critical: XSS in config viewer |
| 10 | C6 | Critical: activity filter URL state |
| 11 | H3, H5 | High: sessions URL filter |
| 12 | H5 | High: cron URL job selection |
| 13 | H4 | High: command palette cron shape |
| 14 | M1 | High: replace remaining unwrapping |
| 15 | H7 | High: capability-aware cron mutations |
| 16 | H2 | High: session patch controls |
| 17 | H6 | High: agents.files procedure |
| 18 | H9 | High: session detail typed unwrapping |
| 19 | H1 | High: new session dialog |
| 20 | M3 | Medium: lint cleanup |
| 21 | M5 | Medium: per-query polling |
| 22 | M10 | Medium: shared hook adoption |
| 23 | M8 | Medium: timezone indicator |
| 24 | L1 | Low: wire recent alerts |
| 25 | L2 | Low: mutation success feedback |
| 26 | L5 | Low: ARIA labels |
| 27 | L3 | Low: topology empty state |
| 28 | — | Verification |
