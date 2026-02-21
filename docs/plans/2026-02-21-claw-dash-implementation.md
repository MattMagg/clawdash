# Claw Dash Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a local web dashboard for OpenClaw providing real-time system topology, session orchestration, cron management, and full command center capabilities.

**Architecture:** Next.js custom server connects to OpenClaw gateway WebSocket (ws://127.0.0.1:18789) as single data source. tRPC API layer serves the React frontend. SQLite stores historical snapshots for trends. Real-time events push via tRPC WebSocket subscriptions.

**Tech Stack:** Next.js (latest), tRPC v11, Drizzle ORM + better-sqlite3, shadcn/ui + Tailwind CSS, @xyflow/react, Tanstack Query, Zod

**Reference:**
- OpenClaw source: `/Users/matthewmaggio/openclaw/`
- Gateway protocol: `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/`
- Runtime data: `/Users/matthewmaggio/.openclaw/`
- Design doc: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-design.md`

**Gateway Protocol Version:** 3 (95 RPC methods, 19 event types)

---

## Phase 1: Project Scaffold & Gateway Client

### Task 1: Scaffold Next.js Project

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `.gitignore`, `.env.local`

**Step 1: Initialize Next.js project**

```bash
cd /Users/matthewmaggio/claw-dash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --turbopack
```

Accept defaults. This creates the base Next.js project with App Router and Tailwind.

**Step 2: Install core dependencies**

```bash
npm install @trpc/server @trpc/client @trpc/tanstack-react-query @tanstack/react-query zod ws better-sqlite3 drizzle-orm @xyflow/react
npm install -D @types/ws @types/better-sqlite3 drizzle-kit
```

**Step 3: Create .env.local with gateway config**

Create: `.env.local`
```
OPENCLAW_GATEWAY_URL=ws://127.0.0.1:18789
OPENCLAW_GATEWAY_TOKEN=<read from ~/.openclaw/.env GATEWAY_AUTH_TOKEN>
OPENCLAW_STATE_DIR=/Users/matthewmaggio/.openclaw
CLAW_DASH_PORT=3939
```

Read the actual token:
```bash
grep GATEWAY_AUTH_TOKEN ~/.openclaw/.env | cut -d= -f2
```

**Step 4: Commit**

```bash
git add -A && git commit -m "feat: scaffold Next.js project with dependencies"
```

---

### Task 2: Gateway WebSocket Client

**Files:**
- Create: `src/lib/gateway/client.ts`
- Create: `src/lib/gateway/types.ts`
- Create: `src/lib/gateway/protocol.ts`

**Step 1: Define gateway protocol types**

Create: `src/lib/gateway/types.ts`

```typescript
// Gateway WebSocket Protocol Types (Protocol Version 3)
// Extracted from OpenClaw source: /Users/matthewmaggio/openclaw/src/gateway/protocol/schema/

export interface ConnectParams {
  minProtocol: number;
  maxProtocol: number;
  client: {
    id: string;
    displayName?: string;
    version: string;
    platform: string;
    deviceFamily?: string;
    modelIdentifier?: string;
    mode: string;
    instanceId?: string;
  };
  caps?: string[];
  auth?: {
    token?: string;
    password?: string;
  };
  role?: string;
  scopes?: string[];
}

export interface HelloOk {
  type: "hello-ok";
  protocol: number;
  server: {
    version: string;
    commit?: string;
    host?: string;
    connId: string;
  };
  features: {
    methods: string[];
    events: string[];
  };
  snapshot: Snapshot;
  policy: {
    maxPayload: number;
    maxBufferedBytes: number;
    tickIntervalMs: number;
  };
}

export interface Snapshot {
  presence: PresenceEntry[];
  health: unknown;
  stateVersion: { presence: number; health: number };
  uptimeMs: number;
  configPath?: string;
  stateDir?: string;
  sessionDefaults?: {
    defaultAgentId: string;
    mainKey: string;
    mainSessionKey: string;
    scope?: string;
  };
  authMode?: "none" | "token" | "password" | "trusted-proxy";
  updateAvailable?: {
    currentVersion: string;
    latestVersion: string;
    channel: string;
  };
}

export interface PresenceEntry {
  host?: string;
  ip?: string;
  version?: string;
  platform?: string;
  deviceFamily?: string;
  mode?: string;
  ts: number;
  instanceId?: string;
  roles?: string[];
  scopes?: string[];
}

export interface RequestFrame {
  type: "req";
  id: string;
  method: string;
  params?: unknown;
}

export interface ResponseFrame {
  type: "res";
  id: string;
  ok: boolean;
  payload?: unknown;
  error?: {
    code: string;
    message: string;
    details?: unknown;
    retryable?: boolean;
    retryAfterMs?: number;
  };
}

export interface EventFrame {
  type: "event";
  event: string;
  payload?: unknown;
  seq?: number;
  stateVersion?: { presence: number; health: number };
}

// --- Domain types ---

export interface AgentSummary {
  id: string;
  name?: string;
  workspace?: string;
  emoji?: string;
  avatar?: string;
  default?: boolean;
  model?: string | { primary?: string; fallbacks?: string[] };
}

export interface SessionRow {
  key: string;
  kind: "direct" | "group" | "global" | "unknown";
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

export interface CronJob {
  id: string;
  agentId: string;
  name: string;
  enabled: boolean;
  notify: boolean;
  createdAtMs: number;
  updatedAtMs: number;
  schedule: CronSchedule;
  sessionTarget: "main" | "isolated";
  wakeMode: "next-heartbeat" | "now";
  payload: CronPayload;
  delivery?: CronDelivery;
  state: CronJobState;
}

export interface CronSchedule {
  kind: "cron" | "at" | "every";
  expr?: string;
  tz?: string;
  at?: string;
  everyMs?: number;
  staggerMs?: number;
}

export interface CronPayload {
  kind: "agentTurn" | "systemEvent";
  message: string;
  model?: string;
  thinking?: string;
  timeoutSeconds?: number;
}

export interface CronDelivery {
  mode: "none" | "announce" | "webhook";
  channel?: string;
  to?: string;
  bestEffort?: boolean;
}

export interface CronJobState {
  nextRunAtMs?: number;
  lastRunAtMs?: number;
  lastStatus?: "ok" | "error" | "timeout";
  lastDurationMs?: number;
  consecutiveErrors?: number;
  lastError?: string | null;
}

export interface CronRunLogEntry {
  ts: number;
  jobId: string;
  action: "finished";
  status?: string;
  error?: string;
  summary?: string;
  sessionId?: string;
  sessionKey?: string;
  runAtMs?: number;
  durationMs?: number;
  nextRunAtMs?: number;
}

export type GatewayEvent =
  | { event: "tick"; payload: { ts: number } }
  | { event: "health"; payload: unknown }
  | { event: "presence"; payload: PresenceEntry }
  | { event: "cron"; payload: CronRunLogEntry }
  | { event: "chat"; payload: ChatEvent }
  | { event: "agent"; payload: AgentEvent }
  | { event: "shutdown"; payload: { reason: string; restartExpectedMs?: number } }
  | { event: "exec.approval.requested"; payload: unknown }
  | { event: "exec.approval.resolved"; payload: unknown }
  | { event: "update-available"; payload: { currentVersion: string; latestVersion: string; channel: string } }
  | { event: string; payload: unknown };

export interface ChatEvent {
  runId: string;
  sessionKey: string;
  seq: number;
  state: "delta" | "final" | "aborted" | "error";
  message?: unknown;
  errorMessage?: string;
  usage?: unknown;
  stopReason?: string;
}

export interface AgentEvent {
  runId: string;
  seq: number;
  stream?: boolean;
  ts: number;
  data?: unknown;
}
```

**Step 2: Build the gateway client**

Create: `src/lib/gateway/client.ts`

```typescript
import WebSocket from "ws";
import { randomUUID } from "crypto";
import { EventEmitter } from "events";
import type {
  ConnectParams,
  HelloOk,
  RequestFrame,
  ResponseFrame,
  EventFrame,
  Snapshot,
  GatewayEvent,
} from "./types";

interface PendingRequest {
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class GatewayClient extends EventEmitter {
  private ws: WebSocket | null = null;
  private pending = new Map<string, PendingRequest>();
  private snapshot: Snapshot | null = null;
  private serverInfo: HelloOk["server"] | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connected = false;

  constructor(
    private url: string,
    private token: string,
    private reconnectMs = 3000,
  ) {
    super();
  }

  get isConnected() {
    return this.connected;
  }

  get currentSnapshot() {
    return this.snapshot;
  }

  get server() {
    return this.serverInfo;
  }

  connect(): void {
    if (this.ws) return;

    this.ws = new WebSocket(this.url);

    this.ws.on("open", () => {
      const params: ConnectParams = {
        minProtocol: 3,
        maxProtocol: 3,
        client: {
          id: `claw-dash-${randomUUID().slice(0, 8)}`,
          displayName: "Claw Dash",
          version: "0.1.0",
          platform: "darwin",
          mode: "dashboard",
        },
        auth: { token: this.token },
        role: "admin",
        scopes: ["*"],
      };
      this.ws!.send(JSON.stringify(params));
    });

    this.ws.on("message", (data) => {
      const frame = JSON.parse(data.toString());

      if (frame.type === "hello-ok") {
        const hello = frame as HelloOk;
        this.snapshot = hello.snapshot;
        this.serverInfo = hello.server;
        this.connected = true;
        this.emit("connected", hello);
        return;
      }

      if (frame.type === "hello-error") {
        this.emit("error", new Error(`Gateway rejected: ${frame.error?.message || "unknown"}`));
        return;
      }

      if (frame.type === "res") {
        const res = frame as ResponseFrame;
        const pending = this.pending.get(res.id);
        if (pending) {
          this.pending.delete(res.id);
          clearTimeout(pending.timer);
          if (res.ok) {
            pending.resolve(res.payload);
          } else {
            pending.reject(new Error(res.error?.message || "RPC error"));
          }
        }
        return;
      }

      if (frame.type === "event") {
        const event = frame as EventFrame;
        this.emit("event", { event: event.event, payload: event.payload } as GatewayEvent);
        this.emit(`event:${event.event}`, event.payload);

        // Update state versions
        if (event.stateVersion) {
          if (this.snapshot) {
            this.snapshot.stateVersion = event.stateVersion;
          }
        }
        return;
      }
    });

    this.ws.on("close", () => {
      this.connected = false;
      this.rejectAllPending("Connection closed");
      this.emit("disconnected");
      this.scheduleReconnect();
    });

    this.ws.on("error", (err) => {
      this.emit("error", err);
    });
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
  }

  async request<T = unknown>(method: string, params?: unknown, timeoutMs = 30000): Promise<T> {
    if (!this.ws || !this.connected) {
      throw new Error("Not connected to gateway");
    }

    const id = randomUUID();
    const frame: RequestFrame = { type: "req", id, method, params };

    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Request ${method} timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      this.pending.set(id, {
        resolve: resolve as (v: unknown) => void,
        reject,
        timer,
      });

      this.ws!.send(JSON.stringify(frame));
    });
  }

  // --- Convenience methods for common RPC calls ---

  async agentsList() {
    return this.request<{
      defaultId: string;
      mainKey: string;
      scope: string;
      agents: Array<{
        id: string;
        name?: string;
        workspace?: string;
        emoji?: string;
        default?: boolean;
        model?: string | { primary?: string };
      }>;
    }>("agents.list");
  }

  async sessionsList(params?: {
    limit?: number;
    activeMinutes?: number;
    includeGlobal?: boolean;
    includeDerivedTitles?: boolean;
    includeLastMessage?: boolean;
    agentId?: string;
    search?: string;
    spawnedBy?: string;
  }) {
    return this.request("sessions.list", params);
  }

  async sessionsPatch(params: { key: string; [k: string]: unknown }) {
    return this.request("sessions.patch", params);
  }

  async cronList(params?: { includeDisabled?: boolean }) {
    return this.request<CronJob[]>("cron.list", params);
  }

  async cronRun(params: { id: string; mode?: "due" | "force" }) {
    return this.request("cron.run", params);
  }

  async cronUpdate(params: { id: string; patch: Record<string, unknown> }) {
    return this.request("cron.update", params);
  }

  async cronRuns(params: { id: string; limit?: number }) {
    return this.request<CronRunLogEntry[]>("cron.runs", params);
  }

  async configGet() {
    return this.request("config.get");
  }

  async chatInject(params: { sessionKey: string; message: string; label?: string }) {
    return this.request("chat.inject", params);
  }

  async chatAbort(params: { sessionKey: string; runId?: string }) {
    return this.request("chat.abort", params);
  }

  async chatHistory(params: { sessionKey: string; limit?: number }) {
    return this.request("chat.history", params);
  }

  async modelsList() {
    return this.request("models.list");
  }

  async channelsStatus(params?: { probe?: boolean; timeoutMs?: number }) {
    return this.request("channels.status", params);
  }

  async logsTail(params?: { cursor?: number; limit?: number; maxBytes?: number }) {
    return this.request("logs.tail", params);
  }

  async healthCheck() {
    return this.request("health");
  }

  async systemStatus() {
    return this.request("status");
  }

  async execApprovalsGet() {
    return this.request("exec.approvals.get");
  }

  async skillsStatus(params?: { agentId?: string }) {
    return this.request("skills.status", params);
  }

  async sessionsUsage(params?: { startDate?: string; endDate?: string; limit?: number }) {
    return this.request("sessions.usage", params);
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.ws = null;
      this.connect();
    }, this.reconnectMs);
  }

  private rejectAllPending(reason: string): void {
    for (const [id, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.reject(new Error(reason));
    }
    this.pending.clear();
  }
}

// Import type needed by convenience methods
import type { CronJob, CronRunLogEntry } from "./types";
```

**Step 3: Create singleton gateway instance**

Create: `src/lib/gateway/index.ts`

```typescript
import { GatewayClient } from "./client";

let gateway: GatewayClient | null = null;

export function getGateway(): GatewayClient {
  if (!gateway) {
    const url = process.env.OPENCLAW_GATEWAY_URL || "ws://127.0.0.1:18789";
    const token = process.env.OPENCLAW_GATEWAY_TOKEN || "";
    gateway = new GatewayClient(url, token);
    gateway.connect();
  }
  return gateway;
}

export { GatewayClient } from "./client";
export * from "./types";
```

**Step 4: Write connection test**

Create: `src/lib/gateway/__tests__/client.test.ts`

```typescript
import { GatewayClient } from "../client";

// Integration test — requires running OpenClaw gateway
describe("GatewayClient", () => {
  const url = process.env.OPENCLAW_GATEWAY_URL || "ws://127.0.0.1:18789";
  const token = process.env.OPENCLAW_GATEWAY_TOKEN || "";

  it("connects to gateway and receives snapshot", async () => {
    const client = new GatewayClient(url, token);
    const hello = await new Promise<any>((resolve, reject) => {
      client.on("connected", resolve);
      client.on("error", reject);
      client.connect();
      setTimeout(() => reject(new Error("timeout")), 5000);
    });

    expect(hello.protocol).toBe(3);
    expect(hello.snapshot).toBeDefined();
    expect(hello.snapshot.presence).toBeDefined();
    expect(hello.server.version).toBeDefined();
    client.disconnect();
  });

  it("lists agents via RPC", async () => {
    const client = new GatewayClient(url, token);
    await new Promise<void>((resolve, reject) => {
      client.on("connected", () => resolve());
      client.on("error", reject);
      client.connect();
      setTimeout(() => reject(new Error("timeout")), 5000);
    });

    const result = await client.agentsList();
    expect(result.agents).toBeInstanceOf(Array);
    expect(result.agents.length).toBeGreaterThan(0);
    client.disconnect();
  });
});
```

**Step 5: Run test to verify gateway connection works**

```bash
OPENCLAW_GATEWAY_TOKEN=$(grep GATEWAY_AUTH_TOKEN ~/.openclaw/.env | cut -d= -f2) npx jest src/lib/gateway/__tests__/client.test.ts --passWithNoTests
```

Expected: PASS (if gateway is running)

**Step 6: Commit**

```bash
git add src/lib/gateway/ && git commit -m "feat: gateway WebSocket client with type-safe RPC"
```

---

### Task 3: Custom Server with Gateway Lifecycle

**Files:**
- Create: `server.ts`
- Modify: `package.json` (scripts)

**Step 1: Create custom server**

Create: `server.ts`

```typescript
import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { getGateway } from "./src/lib/gateway";

const port = parseInt(process.env.CLAW_DASH_PORT || "3939", 10);
const dev = process.env.NODE_ENV !== "production";
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  // Connect to OpenClaw gateway on server start
  const gateway = getGateway();

  gateway.on("connected", (hello) => {
    console.log(`[claw-dash] Connected to OpenClaw gateway v${hello.server.version}`);
    console.log(`[claw-dash] Uptime: ${Math.round(hello.snapshot.uptimeMs / 1000)}s`);
    console.log(`[claw-dash] Methods: ${hello.features.methods.length}, Events: ${hello.features.events.length}`);
  });

  gateway.on("disconnected", () => {
    console.log("[claw-dash] Gateway disconnected, will reconnect...");
  });

  gateway.on("error", (err) => {
    console.error("[claw-dash] Gateway error:", err.message);
  });

  gateway.on("event", (evt) => {
    if (evt.event !== "tick") {
      console.log(`[claw-dash] Event: ${evt.event}`);
    }
  });

  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url!, true);
    handle(req, res, parsedUrl);
  });

  server.listen(port, () => {
    console.log(`[claw-dash] Dashboard running at http://localhost:${port}`);
  });
});
```

**Step 2: Update package.json scripts**

Modify: `package.json` — replace scripts:

```json
{
  "scripts": {
    "dev": "NODE_ENV=development tsx server.ts",
    "build": "next build",
    "start": "NODE_ENV=production node server.js"
  }
}
```

Install tsx for TypeScript server execution:
```bash
cd /Users/matthewmaggio/claw-dash && npm install -D tsx
```

**Step 3: Test the server starts and connects**

```bash
cd /Users/matthewmaggio/claw-dash && npm run dev
```

Expected: Server starts, connects to gateway, logs version info.

**Step 4: Commit**

```bash
git add server.ts package.json && git commit -m "feat: custom server with gateway lifecycle management"
```

---

## Phase 2: Database & tRPC API

### Task 4: SQLite Schema with Drizzle

**Files:**
- Create: `src/lib/db/schema.ts`
- Create: `src/lib/db/index.ts`
- Create: `drizzle.config.ts`

**Step 1: Define SQLite schema**

Create: `src/lib/db/schema.ts`

```typescript
import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

// Historical cron run snapshots
export const cronRuns = sqliteTable("cron_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  jobId: text("job_id").notNull(),
  jobName: text("job_name").notNull(),
  agentId: text("agent_id").notNull(),
  status: text("status"), // ok | error | timeout
  error: text("error"),
  durationMs: integer("duration_ms"),
  runAtMs: integer("run_at_ms").notNull(),
  recordedAt: integer("recorded_at").notNull().$defaultFn(() => Date.now()),
});

// Periodic health snapshots
export const healthSnapshots = sqliteTable("health_snapshots", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  uptimeMs: integer("uptime_ms"),
  agentCount: integer("agent_count"),
  sessionCount: integer("session_count"),
  cronJobsOk: integer("cron_jobs_ok"),
  cronJobsError: integer("cron_jobs_error"),
  gatewayVersion: text("gateway_version"),
  raw: text("raw"), // JSON blob for full snapshot
  recordedAt: integer("recorded_at").notNull().$defaultFn(() => Date.now()),
});

// Session token usage over time
export const tokenUsage = sqliteTable("token_usage", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  agentId: text("agent_id").notNull(),
  sessionKey: text("session_key"),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  cacheRead: integer("cache_read"),
  cacheWrite: integer("cache_write"),
  model: text("model"),
  recordedAt: integer("recorded_at").notNull().$defaultFn(() => Date.now()),
});

// Activity stream events
export const activityEvents = sqliteTable("activity_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  eventType: text("event_type").notNull(), // cron_run | alert | session_start | orchestration | etc
  agentId: text("agent_id"),
  severity: text("severity"), // info | warning | critical
  title: text("title").notNull(),
  detail: text("detail"),
  metadata: text("metadata"), // JSON blob
  recordedAt: integer("recorded_at").notNull().$defaultFn(() => Date.now()),
});
```

**Step 2: Initialize Drizzle + SQLite**

Create: `src/lib/db/index.ts`

```typescript
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import path from "path";

const DB_PATH = path.join(process.env.OPENCLAW_STATE_DIR || "/Users/matthewmaggio/.openclaw", "claw-dash.db");

const sqlite = new Database(DB_PATH);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });
export { schema };
```

Create: `drizzle.config.ts`

```typescript
import type { Config } from "drizzle-kit";

export default {
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: process.env.OPENCLAW_STATE_DIR
      ? `${process.env.OPENCLAW_STATE_DIR}/claw-dash.db`
      : "/Users/matthewmaggio/.openclaw/claw-dash.db",
  },
} satisfies Config;
```

**Step 3: Generate and run initial migration**

```bash
npx drizzle-kit generate
npx drizzle-kit push
```

**Step 4: Commit**

```bash
git add src/lib/db/ drizzle.config.ts drizzle/ && git commit -m "feat: SQLite schema for historical data (cron runs, health, tokens, activity)"
```

---

### Task 5: tRPC Router

**Files:**
- Create: `src/server/trpc.ts`
- Create: `src/server/routers/_app.ts`
- Create: `src/server/routers/system.ts`
- Create: `src/server/routers/agents.ts`
- Create: `src/server/routers/sessions.ts`
- Create: `src/server/routers/cron.ts`
- Create: `src/app/api/trpc/[trpc]/route.ts`

**Step 1: Initialize tRPC**

Create: `src/server/trpc.ts`

```typescript
import { initTRPC } from "@trpc/server";
import { getGateway } from "@/lib/gateway";
import { db } from "@/lib/db";

export const createTRPCContext = () => {
  return {
    gateway: getGateway(),
    db,
  };
};

const t = initTRPC.context<ReturnType<typeof createTRPCContext>>().create();

export const router = t.router;
export const publicProcedure = t.procedure;
```

**Step 2: Create domain routers**

Create: `src/server/routers/system.ts`

```typescript
import { z } from "zod";
import { router, publicProcedure } from "../trpc";

export const systemRouter = router({
  health: publicProcedure.query(async ({ ctx }) => {
    const gw = ctx.gateway;
    if (!gw.isConnected) {
      return { connected: false, snapshot: null, server: null };
    }
    return {
      connected: true,
      snapshot: gw.currentSnapshot,
      server: gw.server,
    };
  }),

  status: publicProcedure.query(async ({ ctx }) => {
    return ctx.gateway.systemStatus();
  }),

  models: publicProcedure.query(async ({ ctx }) => {
    return ctx.gateway.modelsList();
  }),

  channels: publicProcedure
    .input(z.object({ probe: z.boolean().optional() }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.gateway.channelsStatus(input);
    }),

  config: publicProcedure.query(async ({ ctx }) => {
    return ctx.gateway.configGet();
  }),

  logs: publicProcedure
    .input(z.object({
      cursor: z.number().optional(),
      limit: z.number().min(1).max(5000).optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.gateway.logsTail(input);
    }),
});
```

Create: `src/server/routers/agents.ts`

```typescript
import { z } from "zod";
import { router, publicProcedure } from "../trpc";

export const agentsRouter = router({
  list: publicProcedure.query(async ({ ctx }) => {
    return ctx.gateway.agentsList();
  }),

  files: publicProcedure
    .input(z.object({ agentId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.gateway.request("agents.files.list", input);
    }),

  skills: publicProcedure
    .input(z.object({ agentId: z.string().optional() }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.gateway.skillsStatus(input);
    }),
});
```

Create: `src/server/routers/sessions.ts`

```typescript
import { z } from "zod";
import { router, publicProcedure } from "../trpc";

export const sessionsRouter = router({
  list: publicProcedure
    .input(z.object({
      limit: z.number().optional(),
      activeMinutes: z.number().optional(),
      includeGlobal: z.boolean().optional(),
      includeDerivedTitles: z.boolean().optional(),
      includeLastMessage: z.boolean().optional(),
      agentId: z.string().optional(),
      search: z.string().optional(),
      spawnedBy: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.gateway.sessionsList(input);
    }),

  preview: publicProcedure
    .input(z.object({
      keys: z.array(z.string()).min(1),
      limit: z.number().optional(),
    }))
    .query(async ({ ctx, input }) => {
      return ctx.gateway.request("sessions.preview", input);
    }),

  history: publicProcedure
    .input(z.object({
      sessionKey: z.string(),
      limit: z.number().min(1).max(1000).optional(),
    }))
    .query(async ({ ctx, input }) => {
      return ctx.gateway.chatHistory(input);
    }),

  inject: publicProcedure
    .input(z.object({
      sessionKey: z.string(),
      message: z.string(),
      label: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.gateway.chatInject(input);
    }),

  abort: publicProcedure
    .input(z.object({
      sessionKey: z.string(),
      runId: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.gateway.chatAbort(input);
    }),

  patch: publicProcedure
    .input(z.object({
      key: z.string(),
      label: z.string().optional(),
      thinkingLevel: z.string().optional(),
      model: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.gateway.sessionsPatch(input);
    }),

  usage: publicProcedure
    .input(z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      limit: z.number().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.gateway.sessionsUsage(input);
    }),
});
```

Create: `src/server/routers/cron.ts`

```typescript
import { z } from "zod";
import { router, publicProcedure } from "../trpc";

export const cronRouter = router({
  list: publicProcedure
    .input(z.object({ includeDisabled: z.boolean().optional() }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.gateway.cronList(input);
    }),

  runs: publicProcedure
    .input(z.object({
      id: z.string(),
      limit: z.number().min(1).max(5000).optional(),
    }))
    .query(async ({ ctx, input }) => {
      return ctx.gateway.cronRuns(input);
    }),

  run: publicProcedure
    .input(z.object({
      id: z.string(),
      mode: z.enum(["due", "force"]).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.gateway.cronRun(input);
    }),

  toggle: publicProcedure
    .input(z.object({
      id: z.string(),
      enabled: z.boolean(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.gateway.cronUpdate({
        id: input.id,
        patch: { enabled: input.enabled },
      });
    }),
});
```

**Step 3: Create app router**

Create: `src/server/routers/_app.ts`

```typescript
import { router } from "../trpc";
import { systemRouter } from "./system";
import { agentsRouter } from "./agents";
import { sessionsRouter } from "./sessions";
import { cronRouter } from "./cron";

export const appRouter = router({
  system: systemRouter,
  agents: agentsRouter,
  sessions: sessionsRouter,
  cron: cronRouter,
});

export type AppRouter = typeof appRouter;
```

**Step 4: Create API route handler**

Create: `src/app/api/trpc/[trpc]/route.ts`

```typescript
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "@/server/routers/_app";
import { createTRPCContext } from "@/server/trpc";

const handler = (req: Request) =>
  fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: () => createTRPCContext(),
  });

export { handler as GET, handler as POST };
```

**Step 5: Commit**

```bash
git add src/server/ src/app/api/ && git commit -m "feat: tRPC router with system, agents, sessions, cron procedures"
```

---

## Phase 3: UI Shell

### Task 6: shadcn/ui + Layout

**Files:**
- Modify: various config files (via shadcn init)
- Create: `src/app/layout.tsx` (modify)
- Create: `src/components/layout/sidebar.tsx`
- Create: `src/components/layout/topbar.tsx`
- Create: `src/components/providers.tsx`

**Step 1: Initialize shadcn/ui**

```bash
cd /Users/matthewmaggio/claw-dash
npx shadcn@latest init --defaults --yes
npx shadcn@latest add button card badge tabs tooltip scroll-area separator input --yes --overwrite
```

**Step 2: Set up tRPC client provider**

Create: `src/lib/trpc/client.ts`

```typescript
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import type { AppRouter } from "@/server/routers/_app";

export const trpc = createTRPCClient<AppRouter>({
  links: [
    httpBatchLink({
      url: "/api/trpc",
    }),
  ],
});
```

Create: `src/lib/trpc/react.tsx`

```typescript
"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import { createTRPCContext } from "@trpc/tanstack-react-query";
import { useState } from "react";
import type { AppRouter } from "@/server/routers/_app";

export const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>();

export function TRPCReactProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        refetchInterval: 5000, // Refresh every 5s for live data
        staleTime: 2000,
      },
    },
  }));

  const [trpcClient] = useState(() =>
    createTRPCClient<AppRouter>({
      links: [
        httpBatchLink({
          url: "/api/trpc",
        }),
      ],
    })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}
```

**Step 3: Create layout shell**

Create: `src/components/layout/sidebar.tsx`

Sidebar with 5 nav items: Home, Sessions, Cron, Activity, System.
Icon-based, narrow, with tooltips for labels.

Create: `src/components/layout/topbar.tsx`

Top bar with: logo, command palette trigger (⌘K), gateway connection status indicator.

**Step 4: Wire layout into app/layout.tsx**

Wrap children with TRPCReactProvider, render sidebar + topbar + content area.

**Step 5: Commit**

```bash
git add -A && git commit -m "feat: UI shell with sidebar navigation and tRPC provider"
```

---

## Phase 4: Core Views (implement in order)

### Task 7: Home — System Topology

**Files:**
- Create: `src/app/page.tsx`
- Create: `src/components/topology/system-graph.tsx`
- Create: `src/components/topology/agent-node.tsx`
- Create: `src/components/topology/cron-node.tsx`
- Create: `src/components/topology/channel-node.tsx`
- Create: `src/components/home/health-cards.tsx`
- Create: `src/components/home/active-sessions.tsx`
- Create: `src/components/home/recent-alerts.tsx`

**Implementation:**
1. Use @xyflow/react to render the system topology graph
2. Agent nodes as large circles with status color and session badge
3. Cron job nodes as small dots orbiting their agent
4. Channel nodes showing bound agent connections
5. Edges for agent→channel bindings and cross-agent orchestration
6. Health summary cards at top (gateway, agents, cron stats)
7. Active sessions list below topology
8. Data from tRPC: `system.health`, `agents.list`, `cron.list`, `sessions.list`
9. Polling every 5s via Tanstack Query refetchInterval

**Commit:** `feat: home view with system topology graph and health cards`

---

### Task 8: Sessions View

**Files:**
- Create: `src/app/sessions/page.tsx`
- Create: `src/app/sessions/[key]/page.tsx`
- Create: `src/components/sessions/session-list.tsx`
- Create: `src/components/sessions/session-workspace.tsx`
- Create: `src/components/sessions/transcript.tsx`
- Create: `src/components/sessions/config-panel.tsx`
- Create: `src/components/sessions/orchestration-panel.tsx`
- Create: `src/components/sessions/controls-bar.tsx`

**Implementation:**
1. Session list view: table with Agent, Label, Status, Model, Tokens, Last Activity, Origin
2. Filters: by agent, status, origin type (cron/interactive/orchestrated)
3. Session workspace (drill-in): split left/right
   - Left: live transcript panel (from `sessions.history` + polling)
   - Right: tabbed context panel (Config, Orchestration, Artifacts, Stats)
4. Config tab: model, thinking level, skills loaded, tools
5. Orchestration tab: linked sessions via spawnedBy, cross-agent navigation
6. Controls bar: inject message (chat.inject), abort (chat.abort), model change (sessions.patch)
7. Breadcrumb navigation for cross-agent drill-in

**Commit:** `feat: sessions view with transcript viewer and orchestration panel`

---

### Task 9: Cron Dashboard

**Files:**
- Create: `src/app/cron/page.tsx`
- Create: `src/components/cron/status-grid.tsx`
- Create: `src/components/cron/timeline-view.tsx`
- Create: `src/components/cron/run-history.tsx`
- Create: `src/components/cron/job-controls.tsx`

**Implementation:**
1. Status grid: compact card per job with name, agent, schedule, last run status/duration, next run, errors
2. Timeline view: horizontal bars showing when each job fires throughout the day
3. Run history tab: from `cron.runs` RPC, filterable by job/status/date
4. Controls: enable/disable toggle (cron.toggle), manual trigger (cron.run), prompt editor
5. Color coding: green=ok, red=error, gray=never-run, amber=warning (duration > 80% timeout)

**Commit:** `feat: cron dashboard with status grid, timeline, and run history`

---

### Task 10: Activity Stream

**Files:**
- Create: `src/app/activity/page.tsx`
- Create: `src/components/activity/event-feed.tsx`
- Create: `src/components/activity/event-card.tsx`
- Create: `src/components/activity/filters.tsx`

**Implementation:**
1. Unified chronological feed from SQLite activity_events table
2. Event types with icons: cron_run, alert, session_start/end, orchestration, heartbeat, approval, config_change
3. Smart default filter: hide routine noise (successful heartbeats), show failures/orchestrations/alerts
4. "Show all" toggle for full firehose
5. Filter by agent, event type, severity
6. History collector (in server.ts) subscribes to gateway events and writes to SQLite

**Commit:** `feat: activity stream with smart filtering and event cards`

---

### Task 11: System Settings

**Files:**
- Create: `src/app/system/page.tsx`
- Create: `src/components/system/config-editor.tsx`
- Create: `src/components/system/exec-approvals.tsx`
- Create: `src/components/system/skills-list.tsx`
- Create: `src/components/system/models-list.tsx`
- Create: `src/components/system/channels-status.tsx`

**Implementation:**
1. Config editor: readonly JSON viewer with syntax highlighting (config.get)
2. Exec approvals: current allowlists per agent (exec.approvals.get)
3. Skills list: installed skills with source and hash (skills.status)
4. Models list: available model catalog (models.list)
5. Channels: status per channel (channels.status)

**Commit:** `feat: system settings with config viewer and status panels`

---

## Phase 5: Cross-Cutting Features

### Task 12: History Collector

**Files:**
- Create: `src/lib/collector/index.ts`

**Implementation:**
1. Runs in custom server alongside Next.js
2. Subscribes to gateway events (cron, health, chat, agent)
3. Periodically (every 5 min) snapshots: health status, cron job states, token usage
4. Writes to SQLite via Drizzle: cronRuns, healthSnapshots, tokenUsage, activityEvents
5. On "cron" event: write CronRunLogEntry to cronRuns + activityEvents
6. On "health" event: write to healthSnapshots
7. On "chat" final: write session stats to tokenUsage
8. Prune data older than 90 days

**Commit:** `feat: history collector for SQLite time-series data`

---

### Task 13: Command Palette

**Files:**
- Create: `src/components/command-palette.tsx`

**Implementation:**
1. ⌘K trigger (global keyboard shortcut)
2. Search: agents, sessions, cron jobs, config keys
3. Quick actions: "Run [job]", "Wake [agent]", "Open [session]"
4. Navigate: jump to any view
5. Use shadcn/ui Command component (cmdk)

Install: `npx shadcn@latest add command --yes`

**Commit:** `feat: command palette with search and quick actions`

---

### Task 14: Polish & Final Integration

**Steps:**
1. Add loading states and error boundaries to all views
2. Add browser notification support for alerts (Notification API)
3. Responsive layout adjustments
4. Dark mode support (shadcn/ui theme)
5. Add connection status indicator (reconnecting, offline states)
6. Final testing — verify all RPC calls work end-to-end
7. Update README with setup instructions

**Commit:** `feat: polish, error handling, and dark mode`

---

## Implementation Notes

### Gateway Connection Auth

The dashboard authenticates to the gateway using `GATEWAY_AUTH_TOKEN` from `~/.openclaw/.env`. This token must be set in the dashboard's `.env.local` file.

### Data Flow

```
Gateway → (WebSocket) → Custom Server → (tRPC) → React UI
                              ↓
                           SQLite
                        (historical)
```

### Key Gateway RPC Methods Used

| Dashboard Feature | Gateway Methods |
|---|---|
| System Health | `health`, `status`, snapshot on connect |
| Agent Roster | `agents.list`, `agents.files.list` |
| Session List | `sessions.list`, `sessions.preview` |
| Session Viewer | `chat.history`, `chat.inject`, `chat.abort`, `sessions.patch` |
| Cron Dashboard | `cron.list`, `cron.runs`, `cron.run`, `cron.update` |
| Config | `config.get`, `config.patch` |
| Activity | Gateway events → SQLite → tRPC query |
| Channels | `channels.status` |
| Models | `models.list` |
| Skills | `skills.status` |
| Exec Approvals | `exec.approvals.get` |

### File Structure

```
claw-dash/
├── server.ts                          # Custom server (gateway + Next.js)
├── drizzle.config.ts                  # Drizzle ORM config
├── src/
│   ├── app/                           # Next.js App Router pages
│   │   ├── layout.tsx
│   │   ├── page.tsx                   # Home (topology)
│   │   ├── sessions/
│   │   │   ├── page.tsx               # Session list
│   │   │   └── [key]/page.tsx         # Session workspace
│   │   ├── cron/page.tsx              # Cron dashboard
│   │   ├── activity/page.tsx          # Activity stream
│   │   ├── system/page.tsx            # Settings
│   │   └── api/trpc/[trpc]/route.ts   # tRPC handler
│   ├── server/                        # tRPC server
│   │   ├── trpc.ts                    # tRPC init
│   │   └── routers/
│   │       ├── _app.ts                # Root router
│   │       ├── system.ts
│   │       ├── agents.ts
│   │       ├── sessions.ts
│   │       └── cron.ts
│   ├── lib/
│   │   ├── gateway/                   # OpenClaw gateway client
│   │   │   ├── client.ts
│   │   │   ├── types.ts
│   │   │   └── index.ts
│   │   ├── db/                        # SQLite + Drizzle
│   │   │   ├── schema.ts
│   │   │   └── index.ts
│   │   ├── trpc/                      # tRPC client
│   │   │   ├── client.ts
│   │   │   └── react.tsx
│   │   └── collector/                 # History collector
│   │       └── index.ts
│   └── components/
│       ├── layout/                    # Shell
│       │   ├── sidebar.tsx
│       │   └── topbar.tsx
│       ├── providers.tsx
│       ├── command-palette.tsx
│       ├── topology/                  # Home graph
│       │   ├── system-graph.tsx
│       │   ├── agent-node.tsx
│       │   ├── cron-node.tsx
│       │   └── channel-node.tsx
│       ├── home/
│       │   ├── health-cards.tsx
│       │   ├── active-sessions.tsx
│       │   └── recent-alerts.tsx
│       ├── sessions/
│       │   ├── session-list.tsx
│       │   ├── session-workspace.tsx
│       │   ├── transcript.tsx
│       │   ├── config-panel.tsx
│       │   ├── orchestration-panel.tsx
│       │   └── controls-bar.tsx
│       ├── cron/
│       │   ├── status-grid.tsx
│       │   ├── timeline-view.tsx
│       │   ├── run-history.tsx
│       │   └── job-controls.tsx
│       ├── activity/
│       │   ├── event-feed.tsx
│       │   ├── event-card.tsx
│       │   └── filters.tsx
│       └── system/
│           ├── config-editor.tsx
│           ├── exec-approvals.tsx
│           ├── skills-list.tsx
│           ├── models-list.tsx
│           └── channels-status.tsx
└── docs/plans/
    ├── 2026-02-21-claw-dash-design.md
    └── 2026-02-21-claw-dash-implementation.md
```
