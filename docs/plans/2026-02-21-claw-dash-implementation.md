# Claw Dash Implementation Plan (v2 — Post-Review)

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a local web dashboard for OpenClaw providing real-time system topology, session orchestration, cron management, and full command center capabilities.

**Architecture:** Next.js custom server connects to OpenClaw gateway WebSocket (`ws://127.0.0.1:18789`) as single data source. tRPC API layer (HTTP batch) serves the React frontend with polling-based live updates. SQLite stores historical snapshots for trends (deferred to Phase 4).

**Tech Stack:** Next.js (latest), tRPC v11, Drizzle ORM + better-sqlite3, shadcn/ui + Tailwind CSS, @xyflow/react, Tanstack Query, Zod

**Reference:**
- OpenClaw source: `/Users/matthewmaggio/openclaw/`
- Gateway protocol: `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/`
- Gateway methods: `/Users/matthewmaggio/openclaw/src/gateway/server-methods-list.ts`
- Runtime data: `/Users/matthewmaggio/.openclaw/`
- Design doc: `/Users/matthewmaggio/claw-dash/docs/plans/2026-02-21-claw-dash-design.md`

**Gateway Protocol Version:** 3 (91 base RPC methods + dynamic plugin methods, 19 event types)

**Transport Strategy (MVP):** HTTP batch polling via tRPC + Tanstack Query `refetchInterval`. tRPC WebSocket subscriptions are a Phase 5+ enhancement — not used in MVP.

**Review corrections applied:** Handshake contract, client mode/role enums, method naming (dot notation), missing method removal (`chat.inject`, `sessions.usage`), event naming, implementation reordering (UI before DB).

---

## Phase 1: Gateway Connectivity Proof

### Task 0: Validate Gateway Handshake

**Files:**
- Create: `scripts/gateway-probe.ts`

**Purpose:** Prove we can connect, authenticate, and call RPC methods against the live gateway before writing any Next.js code. This is the single highest-risk item — if this fails, nothing else works.

**Step 1: Write the probe script**

Create: `scripts/gateway-probe.ts`

```typescript
/**
 * Gateway connectivity probe — validates handshake, auth, and basic RPC.
 * Run: npx tsx scripts/gateway-probe.ts
 *
 * Requires OPENCLAW_GATEWAY_TOKEN env var or reads from ~/.openclaw/.env
 */
import WebSocket from "ws";
import { randomUUID } from "crypto";
import { readFileSync } from "fs";
import { join } from "path";

// --- Token resolution ---
function resolveToken(): string {
  if (process.env.OPENCLAW_GATEWAY_TOKEN) {
    return process.env.OPENCLAW_GATEWAY_TOKEN;
  }
  try {
    const envPath = join(process.env.HOME || "", ".openclaw", ".env");
    const envFile = readFileSync(envPath, "utf8");
    for (const line of envFile.split("\n")) {
      const trimmed = line.trim();
      if (trimmed.startsWith("GATEWAY_AUTH_TOKEN=")) {
        // Handle both quoted and unquoted values
        let value = trimmed.slice("GATEWAY_AUTH_TOKEN=".length);
        if ((value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }
        return value;
      }
    }
  } catch { /* fall through */ }
  throw new Error("No gateway token found. Set OPENCLAW_GATEWAY_TOKEN or check ~/.openclaw/.env");
}

const GATEWAY_URL = process.env.OPENCLAW_GATEWAY_URL || "ws://127.0.0.1:18789";
const TOKEN = resolveToken();

console.log(`[probe] Connecting to ${GATEWAY_URL}...`);

const ws = new WebSocket(GATEWAY_URL);
let connectReqId: string;

ws.on("open", () => {
  console.log("[probe] WebSocket open. Sending connect handshake...");

  // CRITICAL: Gateway requires a RequestFrame with method "connect",
  // NOT raw ConnectParams. See message-handler.ts:255-261.
  connectReqId = randomUUID();
  const frame = {
    type: "req",
    id: connectReqId,
    method: "connect",
    params: {
      minProtocol: 3,
      maxProtocol: 3,
      client: {
        id: `claw-dash-probe-${randomUUID().slice(0, 8)}`,
        displayName: "Claw Dash Probe",
        version: "0.1.0",
        platform: process.platform,
        // CRITICAL: "dashboard" is NOT a valid mode.
        // Valid modes: webchat, cli, ui, backend, node, probe, test
        // See client-info.ts:22-30
        mode: "probe",
      },
      auth: { token: TOKEN },
      // CRITICAL: Valid roles are "operator" and "node" only.
      // "admin" does NOT exist. See message-handler.ts:341-342
      role: "operator",
    },
  };

  ws.send(JSON.stringify(frame));
});

ws.on("message", (data) => {
  const frame = JSON.parse(data.toString());

  // The connect response is a ResponseFrame, not a standalone "hello-ok" frame.
  // hello-ok payload is inside res.payload. See message-handler.ts:922
  if (frame.type === "res" && frame.id === connectReqId) {
    if (!frame.ok) {
      console.error("[probe] HANDSHAKE FAILED:", frame.error);
      ws.close();
      process.exit(1);
    }

    const hello = frame.payload;
    console.log("[probe] HANDSHAKE OK");
    console.log(`  Protocol: ${hello.protocol}`);
    console.log(`  Server: ${hello.server.version} (${hello.server.connId})`);
    console.log(`  Methods: ${hello.features.methods.length}`);
    console.log(`  Events: ${hello.features.events.length}`);
    console.log(`  Uptime: ${Math.round(hello.snapshot.uptimeMs / 1000)}s`);
    console.log(`  Auth mode: ${hello.snapshot.authMode || "unknown"}`);

    // Log available methods for reference
    console.log("\n[probe] Available methods:");
    for (const m of hello.features.methods.sort()) {
      console.log(`  ${m}`);
    }

    console.log("\n[probe] Available events:");
    for (const e of hello.features.events.sort()) {
      console.log(`  ${e}`);
    }

    // Now test a basic RPC call
    testRPC();
    return;
  }

  if (frame.type === "res") {
    handleRPCResponse(frame);
    return;
  }

  if (frame.type === "event") {
    console.log(`[probe] Event: ${frame.event}`);
    return;
  }
});

// --- RPC test ---
const pendingRPCs = new Map<string, { method: string; resolve: (v: unknown) => void }>();

function callRPC(method: string, params?: unknown): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const id = randomUUID();
    pendingRPCs.set(id, { method, resolve });
    // All methods use DOT notation: agents.list, cron.list, etc.
    ws.send(JSON.stringify({ type: "req", id, method, params }));
    setTimeout(() => {
      if (pendingRPCs.has(id)) {
        pendingRPCs.delete(id);
        reject(new Error(`RPC ${method} timed out`));
      }
    }, 10000);
  });
}

function handleRPCResponse(frame: { id: string; ok: boolean; payload?: unknown; error?: unknown }) {
  const pending = pendingRPCs.get(frame.id);
  if (!pending) return;
  pendingRPCs.delete(frame.id);

  if (frame.ok) {
    console.log(`[probe] RPC ${pending.method}: OK`);
    pending.resolve(frame.payload);
  } else {
    console.error(`[probe] RPC ${pending.method}: FAILED`, frame.error);
    pending.resolve(null);
  }
}

async function testRPC() {
  console.log("\n[probe] Testing RPC methods...\n");

  // Test core methods the dashboard needs
  const tests = [
    "agents.list",
    "sessions.list",
    "cron.list",
    "health",
    "channels.status",
    "models.list",
    "config.get",
    "chat.history",    // Needs params, will fail gracefully
    "skills.status",
    "exec.approvals.get",
    "logs.tail",
  ];

  for (const method of tests) {
    try {
      const result = await callRPC(method);
      if (result) {
        const preview = JSON.stringify(result).slice(0, 120);
        console.log(`  → ${preview}...`);
      }
    } catch (err) {
      console.error(`  → Error: ${err}`);
    }
    console.log();
  }

  // Test methods that DON'T exist (verify they fail gracefully)
  console.log("[probe] Testing non-existent methods (should fail)...\n");
  for (const method of ["chat.inject", "sessions.usage"]) {
    try {
      await callRPC(method);
    } catch (err) {
      console.log(`  ${method}: Expected failure confirmed`);
    }
  }

  console.log("\n[probe] All tests complete. Closing connection.");
  ws.close();
  process.exit(0);
}

ws.on("close", (code, reason) => {
  console.log(`[probe] Connection closed: ${code} ${reason.toString()}`);
});

ws.on("error", (err) => {
  console.error(`[probe] Connection error:`, err.message);
  process.exit(1);
});
```

**Step 2: Install minimal deps and run the probe**

```bash
cd /Users/matthewmaggio/claw-dash
npm init -y
npm install ws
npm install -D tsx @types/ws @types/node typescript
npx tsx scripts/gateway-probe.ts
```

**Expected output:**
- `HANDSHAKE OK` with protocol 3
- List of available methods (91+ base methods, dot notation)
- List of available events (19 events)
- `agents.list` returns agent array
- `sessions.list` returns session array
- `cron.list` returns cron jobs
- `chat.inject` and `sessions.usage` return errors (confirming they don't exist)

**Pass criteria:**
1. Handshake succeeds with `mode: "probe"` and `role: "operator"`
2. At least `agents.list`, `sessions.list`, `cron.list`, `health` return OK
3. Method/event counts logged match expectations

**Step 3: Commit**

```bash
git add scripts/ package.json package-lock.json && git commit -m "feat: gateway connectivity probe — validates handshake and RPC access"
```

---

## Phase 2: Project Scaffold & Gateway Client

### Task 1: Scaffold Next.js Project

**Files:**
- Create: `package.json` (update), `tsconfig.json`, `next.config.ts`, `.gitignore`, `.env.local`

**Step 1: Initialize Next.js project**

```bash
cd /Users/matthewmaggio/claw-dash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --turbopack
```

Accept defaults. This creates the base Next.js project with App Router and Tailwind.

**Step 2: Install core dependencies**

```bash
npm install @trpc/server @trpc/client @trpc/tanstack-react-query @tanstack/react-query zod ws @xyflow/react
npm install -D @types/ws tsx
```

Note: `better-sqlite3`, `drizzle-orm`, and `drizzle-kit` are deferred to Phase 4 (SQLite).

**Step 3: Create .env.local with gateway config**

Create: `.env.local`
```
OPENCLAW_GATEWAY_URL=ws://127.0.0.1:18789
OPENCLAW_GATEWAY_TOKEN=<paste token from probe output or ~/.openclaw/.env>
CLAW_DASH_PORT=3939
```

Token resolution: Reuse the robust `resolveToken()` pattern from the probe script in the gateway client, rather than brittle `grep | cut` shell commands.

**Step 4: Commit**

```bash
git add -A && git commit -m "feat: scaffold Next.js project with dependencies"
```

---

### Task 2: Gateway WebSocket Client

**Files:**
- Create: `src/lib/gateway/client.ts`
- Create: `src/lib/gateway/types.ts`
- Create: `src/lib/gateway/index.ts`

**Step 1: Define gateway protocol types**

Create: `src/lib/gateway/types.ts`

```typescript
// Gateway WebSocket Protocol Types (Protocol Version 3)
// Source of truth: /Users/matthewmaggio/openclaw/src/gateway/protocol/schema/
// Method list: /Users/matthewmaggio/openclaw/src/gateway/server-methods-list.ts

// --- Valid enums from OpenClaw source ---

// client-info.ts:22-30
export type GatewayClientMode = "webchat" | "cli" | "ui" | "backend" | "node" | "probe" | "test";

// message-handler.ts:341-342
export type GatewayRole = "operator" | "node";

// --- Frame types ---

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
    mode: GatewayClientMode;
    instanceId?: string;
  };
  caps?: string[];
  auth?: {
    token?: string;
    password?: string;
  };
  role?: GatewayRole;
  // Note: Scopes may be cleared for non-device-bound connections.
  // See message-handler.ts:482-492. Don't rely on wildcard scopes.
  scopes?: string[];
}

export interface HelloOkPayload {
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

// Gateway events use dot notation throughout.
// See events.ts — e.g., GATEWAY_EVENT_UPDATE_AVAILABLE = "update.available"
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
  | { event: "update.available"; payload: { currentVersion: string; latestVersion: string; channel: string } }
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
  HelloOkPayload,
  RequestFrame,
  ResponseFrame,
  EventFrame,
  Snapshot,
  GatewayEvent,
  CronJob,
  CronRunLogEntry,
} from "./types";

interface PendingRequest {
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class GatewayClient extends EventEmitter {
  private ws: WebSocket | null = null;
  private pending = new Map<string, PendingRequest>();
  private helloPayload: HelloOkPayload | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connected = false;
  private connectReqId: string | null = null;
  private availableMethods: Set<string> = new Set();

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

  get currentSnapshot(): Snapshot | null {
    return this.helloPayload?.snapshot ?? null;
  }

  get server() {
    return this.helloPayload?.server ?? null;
  }

  get methods(): string[] {
    return this.helloPayload?.features.methods ?? [];
  }

  get events(): string[] {
    return this.helloPayload?.features.events ?? [];
  }

  /** Check if a method is available before calling it */
  hasMethod(method: string): boolean {
    return this.availableMethods.has(method);
  }

  connect(): void {
    if (this.ws) return;

    this.ws = new WebSocket(this.url);

    this.ws.on("open", () => {
      // CRITICAL: Handshake MUST be a RequestFrame with method "connect".
      // Raw ConnectParams will be rejected with 1008 invalid handshake.
      // Source: message-handler.ts:255-261
      this.connectReqId = randomUUID();

      const connectParams: ConnectParams = {
        minProtocol: 3,
        maxProtocol: 3,
        client: {
          id: `claw-dash-${randomUUID().slice(0, 8)}`,
          displayName: "Claw Dash",
          version: "0.1.0",
          platform: process.platform,
          // Valid modes: webchat, cli, ui, backend, node, probe, test
          // Source: client-info.ts:22-30
          mode: "backend",
        },
        auth: { token: this.token },
        // Valid roles: "operator" | "node" only. "admin" does NOT exist.
        // Source: message-handler.ts:341-342
        role: "operator",
      };

      const frame: RequestFrame = {
        type: "req",
        id: this.connectReqId,
        method: "connect",
        params: connectParams,
      };

      this.ws!.send(JSON.stringify(frame));
    });

    this.ws.on("message", (data) => {
      const frame = JSON.parse(data.toString());

      if (frame.type === "res") {
        const res = frame as ResponseFrame;

        // Handle the connect response specially — hello-ok is in res.payload.
        // Source: message-handler.ts:922
        if (res.id === this.connectReqId) {
          this.connectReqId = null;
          if (res.ok && res.payload) {
            this.helloPayload = res.payload as HelloOkPayload;
            this.availableMethods = new Set(this.helloPayload.features.methods);
            this.connected = true;
            this.emit("connected", this.helloPayload);
          } else {
            this.emit("error", new Error(
              `Gateway handshake failed: ${res.error?.message || "unknown"}`
            ));
          }
          return;
        }

        // Handle normal RPC responses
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

        if (event.stateVersion && this.helloPayload) {
          this.helloPayload.snapshot.stateVersion = event.stateVersion;
        }
        return;
      }
    });

    this.ws.on("close", () => {
      this.connected = false;
      this.connectReqId = null;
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
    // All methods use DOT notation: agents.list, cron.list, etc.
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

  // --- Convenience methods for verified gateway RPC calls ---
  // Only methods confirmed to exist in server-methods-list.ts are included.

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

  // chat.send is the available method. chat.inject does NOT exist in the
  // gateway method list (schema exists but is not wired up).
  // Source: server-methods-list.ts:92-94
  async chatSend(params: { sessionKey: string; message: string; label?: string }) {
    return this.request("chat.send", params);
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

  // sessions.usage does NOT exist. Compute token usage client-side by
  // aggregating inputTokens/outputTokens from sessions.list results.
  // Source: server-methods-list.ts:51-56

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.ws = null;
      this.connect();
    }, this.reconnectMs);
  }

  private rejectAllPending(reason: string): void {
    for (const [, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.reject(new Error(reason));
    }
    this.pending.clear();
  }
}
```

**Step 3: Create singleton gateway instance**

Create: `src/lib/gateway/index.ts`

```typescript
import { GatewayClient } from "./client";
import { readFileSync } from "fs";
import { join } from "path";

let gateway: GatewayClient | null = null;

/** Resolve token robustly — handles quoted/unquoted values in .env */
function resolveToken(): string {
  if (process.env.OPENCLAW_GATEWAY_TOKEN) {
    return process.env.OPENCLAW_GATEWAY_TOKEN;
  }
  try {
    const envPath = join(process.env.HOME || "", ".openclaw", ".env");
    const envFile = readFileSync(envPath, "utf8");
    for (const line of envFile.split("\n")) {
      const trimmed = line.trim();
      if (trimmed.startsWith("GATEWAY_AUTH_TOKEN=")) {
        let value = trimmed.slice("GATEWAY_AUTH_TOKEN=".length);
        if ((value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }
        return value;
      }
    }
  } catch { /* fall through */ }
  return "";
}

export function getGateway(): GatewayClient {
  if (!gateway) {
    const url = process.env.OPENCLAW_GATEWAY_URL || "ws://127.0.0.1:18789";
    const token = resolveToken();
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
import { readFileSync } from "fs";
import { join } from "path";

function resolveToken(): string {
  if (process.env.OPENCLAW_GATEWAY_TOKEN) return process.env.OPENCLAW_GATEWAY_TOKEN;
  try {
    const envFile = readFileSync(join(process.env.HOME || "", ".openclaw", ".env"), "utf8");
    for (const line of envFile.split("\n")) {
      if (line.trim().startsWith("GATEWAY_AUTH_TOKEN=")) {
        let v = line.trim().slice("GATEWAY_AUTH_TOKEN=".length);
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
          v = v.slice(1, -1);
        return v;
      }
    }
  } catch {}
  return "";
}

// Integration test — requires running OpenClaw gateway
describe("GatewayClient", () => {
  const url = process.env.OPENCLAW_GATEWAY_URL || "ws://127.0.0.1:18789";
  const token = resolveToken();

  it("connects to gateway and receives hello payload", async () => {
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
    expect(hello.features.methods.length).toBeGreaterThan(80);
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

  it("exposes available methods for capability checking", async () => {
    const client = new GatewayClient(url, token);
    await new Promise<void>((resolve, reject) => {
      client.on("connected", () => resolve());
      client.on("error", reject);
      client.connect();
      setTimeout(() => reject(new Error("timeout")), 5000);
    });

    // Verified to exist
    expect(client.hasMethod("agents.list")).toBe(true);
    expect(client.hasMethod("sessions.list")).toBe(true);
    expect(client.hasMethod("chat.send")).toBe(true);

    // Verified to NOT exist
    expect(client.hasMethod("chat.inject")).toBe(false);
    expect(client.hasMethod("sessions.usage")).toBe(false);

    client.disconnect();
  });
});
```

**Step 5: Run test to verify gateway connection works**

```bash
cd /Users/matthewmaggio/claw-dash && npx jest src/lib/gateway/__tests__/client.test.ts --passWithNoTests
```

Expected: PASS (if gateway is running)

**Step 6: Commit**

```bash
git add src/lib/gateway/ && git commit -m "feat: gateway WebSocket client with correct handshake and type-safe RPC"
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

  gateway.on("error", (err: Error) => {
    console.error("[claw-dash] Gateway error:", err.message);
  });

  gateway.on("event", (evt: { event: string }) => {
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
    "start": "NODE_ENV=production node server.js",
    "probe": "tsx scripts/gateway-probe.ts"
  }
}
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

## Phase 3: tRPC API & UI Shell

### Task 4: tRPC Router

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

export const createTRPCContext = () => {
  return {
    gateway: getGateway(),
  };
};

const t = initTRPC.context<ReturnType<typeof createTRPCContext>>().create();

export const router = t.router;
export const publicProcedure = t.procedure;
```

Note: No `db` in context yet — SQLite is deferred to Phase 4.

**Step 2: Create domain routers**

Create: `src/server/routers/system.ts`

```typescript
import { z } from "zod";
import { router, publicProcedure } from "../trpc";

export const systemRouter = router({
  health: publicProcedure.query(async ({ ctx }) => {
    const gw = ctx.gateway;
    if (!gw.isConnected) {
      return { connected: false, snapshot: null, server: null, methods: [], events: [] };
    }
    return {
      connected: true,
      snapshot: gw.currentSnapshot,
      server: gw.server,
      methods: gw.methods,
      events: gw.events,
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

  // Uses chat.send (chat.inject does not exist in the gateway method list).
  send: publicProcedure
    .input(z.object({
      sessionKey: z.string(),
      message: z.string(),
      label: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.gateway.chatSend(input);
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

  // Token usage aggregation — computed from sessions.list metadata
  // since sessions.usage does not exist as a gateway method.
  usage: publicProcedure
    .input(z.object({ agentId: z.string().optional() }).optional())
    .query(async ({ ctx, input }) => {
      const sessions = await ctx.gateway.sessionsList({
        ...input,
        includeDerivedTitles: true,
      }) as { rows?: Array<{
        key: string;
        model?: string;
        inputTokens?: number;
        outputTokens?: number;
        totalTokens?: number;
        contextTokens?: number;
      }> };

      const rows = sessions.rows ?? [];
      return {
        totalInput: rows.reduce((sum, s) => sum + (s.inputTokens ?? 0), 0),
        totalOutput: rows.reduce((sum, s) => sum + (s.outputTokens ?? 0), 0),
        totalTokens: rows.reduce((sum, s) => sum + (s.totalTokens ?? 0), 0),
        sessionCount: rows.length,
        byModel: Object.entries(
          rows.reduce<Record<string, { input: number; output: number; count: number }>>((acc, s) => {
            const model = s.model ?? "unknown";
            if (!acc[model]) acc[model] = { input: 0, output: 0, count: 0 };
            acc[model].input += s.inputTokens ?? 0;
            acc[model].output += s.outputTokens ?? 0;
            acc[model].count += 1;
            return acc;
          }, {})
        ).map(([model, stats]) => ({ model, ...stats })),
      };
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

### Task 5: shadcn/ui + Layout Shell

**Files:**
- Modify: various config files (via shadcn init)
- Create: `src/app/layout.tsx` (modify)
- Create: `src/components/layout/sidebar.tsx`
- Create: `src/components/layout/topbar.tsx`
- Create: `src/lib/trpc/react.tsx`
- Create: `src/lib/trpc/client.ts`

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
        refetchInterval: 5000, // Poll every 5s for live data (MVP transport)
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
Connection indicator should show:
- Green dot + "Connected" when gateway is live
- Yellow dot + "Reconnecting..." during reconnect
- Red dot + "Offline" when gateway unreachable

**Step 4: Wire layout into app/layout.tsx**

Wrap children with TRPCReactProvider, render sidebar + topbar + content area.

**Step 5: Commit**

```bash
git add -A && git commit -m "feat: UI shell with sidebar navigation, connection status, and tRPC provider"
```

---

## Phase 4: Core Views

### Task 6: Home — System Topology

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
10. Graceful degraded state when gateway disconnected (show last-known data, dimmed)

**Commit:** `feat: home view with system topology graph and health cards`

---

### Task 7: Sessions View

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
   - Right: tabbed context panel (Config, Orchestration, Stats)
4. Config tab: model, thinking level, skills loaded, tools
5. Orchestration tab: linked sessions via spawnedBy, cross-agent navigation
6. Controls bar:
   - Send message (`chat.send`) — human-in-the-loop
   - Abort session (`chat.abort`)
   - Change model/thinking level (`sessions.patch`)
7. Breadcrumb navigation for cross-agent drill-in
8. Token usage stats computed client-side from session metadata (no `sessions.usage` needed)

**Commit:** `feat: sessions view with transcript viewer and orchestration panel`

---

### Task 8: Cron Dashboard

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
4. Controls: enable/disable toggle (`cron.toggle`), manual trigger (`cron.run`), prompt viewer
5. Color coding: green=ok, red=error, gray=never-run, amber=warning (duration > 80% timeout)

**Commit:** `feat: cron dashboard with status grid, timeline, and run history`

---

### Task 9: Activity Stream

**Files:**
- Create: `src/app/activity/page.tsx`
- Create: `src/components/activity/event-feed.tsx`
- Create: `src/components/activity/event-card.tsx`
- Create: `src/components/activity/filters.tsx`

**Implementation:**
1. Unified chronological feed sourced from gateway events (stored in-memory ring buffer on server)
2. Event types with icons: cron_run, alert, session_start/end, orchestration, heartbeat, approval, config_change
3. Smart default filter: hide routine noise (successful heartbeats, tick events), show failures/orchestrations/alerts
4. "Show all" toggle for full firehose
5. Filter by agent, event type, severity
6. Server-side: Add `EventCollector` to custom server that subscribes to gateway events and maintains a bounded in-memory log (last 1000 events). Expose via tRPC procedure. SQLite persistence added in Phase 5.

**Commit:** `feat: activity stream with smart filtering and event cards`

---

### Task 10: System Settings

**Files:**
- Create: `src/app/system/page.tsx`
- Create: `src/components/system/config-viewer.tsx`
- Create: `src/components/system/exec-approvals.tsx`
- Create: `src/components/system/skills-list.tsx`
- Create: `src/components/system/models-list.tsx`
- Create: `src/components/system/channels-status.tsx`
- Create: `src/components/system/gateway-diagnostics.tsx`

**Implementation:**
1. Config viewer: readonly JSON viewer with syntax highlighting (`config.get`)
2. Exec approvals: current allowlists per agent (`exec.approvals.get`)
3. Skills list: installed skills with source and hash (`skills.status`)
4. Models list: available model catalog (`models.list`)
5. Channels: status per channel (`channels.status`)
6. **Gateway diagnostics panel** (new, recommended by reviews):
   - Connection status, handshake details, connection uptime
   - Available methods count and list
   - Available events count and list
   - Capability snapshot from hello payload

**Commit:** `feat: system settings with config viewer, diagnostics, and status panels`

---

## Phase 5: Persistence & Polish

### Task 11: SQLite Schema & History Collector

**Files:**
- Create: `src/lib/db/schema.ts`
- Create: `src/lib/db/index.ts`
- Create: `drizzle.config.ts`
- Create: `src/lib/collector/index.ts`

**Step 1: Install deferred dependencies**

```bash
npm install better-sqlite3 drizzle-orm
npm install -D @types/better-sqlite3 drizzle-kit
```

**Step 2: Define SQLite schema**

Same as original plan — 4 tables: `cron_runs`, `health_snapshots`, `token_usage`, `activity_events`.

**Step 3: Build history collector**

1. Runs in custom server alongside Next.js
2. Subscribes to gateway events (cron, health, chat, agent)
3. Periodically (every 5 min) snapshots: health status, cron job states, token usage
4. Writes to SQLite via Drizzle
5. On "cron" event: write CronRunLogEntry to cronRuns + activityEvents
6. On "health" event: write to healthSnapshots
7. On "chat" final: write session stats to tokenUsage
8. Prune data older than 90 days

**Step 4: Update tRPC context to include db**

**Step 5: Add historical trend queries to tRPC routers**

**Commit:** `feat: SQLite schema and history collector for time-series data`

---

### Task 12: Command Palette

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

### Task 13: Polish & Final Integration

**Steps:**
1. Add loading states and error boundaries to all views
2. Add browser notification support for alerts (Notification API)
3. Responsive layout adjustments
4. Dark mode support (shadcn/ui theme)
5. Connection status indicator enhancements (reconnecting animation, offline banner)
6. Graceful degraded mode when gateway unavailable (show cached data, disable mutations)
7. Final testing — verify all RPC calls work end-to-end
8. Update README with setup instructions

**Commit:** `feat: polish, error handling, dark mode, and degraded mode`

---

## Implementation Notes

### Gateway Connection Auth

The dashboard authenticates to the gateway using `GATEWAY_AUTH_TOKEN` from `~/.openclaw/.env`. The client resolves this token robustly — handling quoted values, environment variable override, and fallback.

**Client identity:**
- Mode: `"backend"` (dashboard is a backend consumer of the gateway)
- Role: `"operator"` (full read/write access to all methods)
- No scopes specified (avoids device-binding scope clearing)

### Data Flow

```
Gateway → (WebSocket) → Custom Server → (tRPC HTTP batch) → React UI
                              ↓                                  ↑
                        Event Collector ──────────────────────────┘
                              ↓ (Phase 5)
                           SQLite
                        (historical)
```

### Transport Strategy

**MVP (Phases 1-4):** HTTP batch polling via tRPC + Tanstack Query `refetchInterval: 5000`. This is simple, reliable, and sufficient for a single-operator dashboard.

**Future enhancement (Phase 5+):** tRPC WebSocket subscriptions for true real-time push. Requires `@trpc/server/adapters/ws` and WebSocket transport link on client.

### Key Gateway RPC Methods Used

All methods use **dot notation** (e.g., `agents.list`, not `agents:list`).

| Dashboard Feature | Gateway Methods |
|---|---|
| System Health | `health`, `status`, snapshot on connect |
| Agent Roster | `agents.list`, `agents.files.list` |
| Session List | `sessions.list`, `sessions.preview` |
| Session Viewer | `chat.history`, `chat.send`, `chat.abort`, `sessions.patch` |
| Cron Dashboard | `cron.list`, `cron.runs`, `cron.run`, `cron.update` |
| Config | `config.get` |
| Activity | Gateway events → in-memory → tRPC query (SQLite in Phase 5) |
| Channels | `channels.status` |
| Models | `models.list` |
| Skills | `skills.status` |
| Exec Approvals | `exec.approvals.get` |
| Logs | `logs.tail` |

**Methods NOT available (removed from plan):**
- ~~`chat.inject`~~ — Schema exists but not wired up. Use `chat.send` instead.
- ~~`sessions.usage`~~ — Does not exist. Aggregate from `sessions.list` metadata.

### File Structure

```
claw-dash/
├── scripts/
│   └── gateway-probe.ts                  # Connectivity validation script
├── server.ts                              # Custom server (gateway + Next.js)
├── drizzle.config.ts                      # Drizzle ORM config (Phase 5)
├── src/
│   ├── app/                               # Next.js App Router pages
│   │   ├── layout.tsx
│   │   ├── page.tsx                       # Home (topology)
│   │   ├── sessions/
│   │   │   ├── page.tsx                   # Session list
│   │   │   └── [key]/page.tsx             # Session workspace
│   │   ├── cron/page.tsx                  # Cron dashboard
│   │   ├── activity/page.tsx              # Activity stream
│   │   ├── system/page.tsx                # Settings + diagnostics
│   │   └── api/trpc/[trpc]/route.ts       # tRPC handler
│   ├── server/                            # tRPC server
│   │   ├── trpc.ts                        # tRPC init
│   │   └── routers/
│   │       ├── _app.ts                    # Root router
│   │       ├── system.ts
│   │       ├── agents.ts
│   │       ├── sessions.ts
│   │       └── cron.ts
│   ├── lib/
│   │   ├── gateway/                       # OpenClaw gateway client
│   │   │   ├── client.ts
│   │   │   ├── types.ts
│   │   │   ├── index.ts
│   │   │   └── __tests__/client.test.ts
│   │   ├── db/                            # SQLite + Drizzle (Phase 5)
│   │   │   ├── schema.ts
│   │   │   └── index.ts
│   │   ├── trpc/                          # tRPC client
│   │   │   ├── client.ts
│   │   │   └── react.tsx
│   │   └── collector/                     # Event collector
│   │       └── index.ts
│   └── components/
│       ├── layout/                        # Shell
│       │   ├── sidebar.tsx
│       │   └── topbar.tsx
│       ├── command-palette.tsx
│       ├── topology/                      # Home graph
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
│           ├── config-viewer.tsx
│           ├── exec-approvals.tsx
│           ├── skills-list.tsx
│           ├── models-list.tsx
│           ├── channels-status.tsx
│           └── gateway-diagnostics.tsx
└── docs/plans/
    ├── 2026-02-21-claw-dash-design.md
    ├── 2026-02-21-claw-dash-implementation.md
    ├── 2026-02-21-claw-dash-spec-review.md
    └── 2026-02-21-claw-dash-readiness-review.md
```

---

## Review Corrections Applied (Changelog)

| Issue | Original Plan | Corrected Plan | Source |
|---|---|---|---|
| Handshake format | Raw ConnectParams sent on WS open | Wrapped in `RequestFrame` with `method: "connect"` | message-handler.ts:255-261 |
| Hello-ok parsing | Standalone frame `type: "hello-ok"` | Response payload in `ResponseFrame` for connect request | message-handler.ts:922 |
| Client mode | `"dashboard"` | `"backend"` | client-info.ts:22-30 |
| Client role | `"admin"` | `"operator"` | message-handler.ts:341-342 |
| Scopes | `["*"]` | Omitted (avoid device-binding clearing) | message-handler.ts:482-492 |
| Method naming | Mixed colon/dot in docs | All dot notation throughout | server-methods-list.ts |
| Method count | 95 | 91 base + dynamic plugin methods | server-methods-list.ts |
| `chat.inject` | Used for human-in-the-loop | Replaced with `chat.send` | server-methods-list.ts:92-94 |
| `sessions.usage` | Used for token aggregation | Client-side aggregation from `sessions.list` | server-methods-list.ts:51-56 |
| Event naming | `update-available` | `update.available` | events.ts:3 |
| Transport | tRPC WS subscriptions claimed | HTTP batch polling MVP, WS future | Both reviews |
| Implementation order | DB (Phase 2) before UI (Phase 3) | UI (Phase 3-4) before DB (Phase 5) | Both reviews |
| Token parsing | `grep \| cut` | Robust line-by-line parser with quote handling | Readiness review |
| Task 0 | Did not exist | Gateway connectivity probe added | Both reviews |
| Gateway diagnostics | Did not exist | Added to System Settings view | Spec review |
| Degraded mode | Not addressed | Explicit offline/reconnecting states | Both reviews |
