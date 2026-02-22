# Data Model: Claw Dash MVP

**Feature**: 001-claw-dash-mvp
**Date**: 2026-02-21
**Source**: Gateway protocol v3 types + spec.md entity definitions

## Overview

All entities are sourced from the OpenClaw gateway via RPC. The dashboard does
NOT own or manage any of these entities — it reads and (in some cases) mutates
them through gateway methods. SQLite tables (Phase 5) store derived historical
snapshots, not authoritative state.

---

## Gateway-Sourced Entities (Live State)

### Agent

**Source**: `agents.list` RPC
**Mutability**: Read-only from dashboard

| Field | Type | Description |
|-------|------|-------------|
| id | string | Unique agent identifier |
| name | string? | Display name |
| workspace | string? | Workspace directory path |
| emoji | string? | Agent emoji/avatar |
| default | boolean? | Whether this is the default agent |
| model | string \| { primary?: string; fallbacks?: string[] }? | Model configuration |

**Relationships**:
- Has many Sessions (via `agentId` filter on `sessions.list`)
- Has many CronJobs (via `agentId` field)
- Bound to Channels (via channel config)

---

### Session

**Source**: `sessions.list` RPC
**Mutability**: Patch via `sessions.patch`, interact via `chat.send`/`chat.abort`

| Field | Type | Description |
|-------|------|-------------|
| key | string | Unique session key |
| kind | "direct" \| "group" \| "global" \| "unknown" | Session type |
| label | string? | Human-readable label |
| displayName | string? | Display name override |
| derivedTitle | string? | Auto-generated title |
| lastMessagePreview | string? | Last message snippet |
| channel | string? | Originating channel |
| subject | string? | Session subject |
| chatType | string? | Chat type identifier |
| origin | SessionOrigin? | Session origin details |
| updatedAt | number \| null | Last update timestamp (ms) |
| sessionId | string? | Internal session ID |
| spawnedBy | string? | Parent session key (cross-agent orchestration) |
| spawnDepth | number? | Orchestration nesting depth |
| thinkingLevel | string? | Current thinking level |
| modelProvider | string? | Model provider name |
| model | string? | Current model |
| inputTokens | number? | Cumulative input tokens |
| outputTokens | number? | Cumulative output tokens |
| totalTokens | number? | Cumulative total tokens |
| contextTokens | number? | Context window tokens used |

**Nested: SessionOrigin**

| Field | Type | Description |
|-------|------|-------------|
| label | string? | Origin label |
| provider | string? | Provider identifier |
| surface | string? | Originating surface (cli, slack, web, etc.) |
| chatType | string? | Chat type |
| from | string? | Sender identifier |
| to | string? | Recipient identifier |

**Relationships**:
- Belongs to Agent (via agent context in session)
- Has optional parent Session (via `spawnedBy`)
- Has chat transcript (via `chat.history`)

---

### CronJob

**Source**: `cron.list` RPC
**Mutability**: Toggle via `cron.update`, trigger via `cron.run`

| Field | Type | Description |
|-------|------|-------------|
| id | string | Unique job ID |
| agentId | string | Target agent |
| name | string | Job name |
| enabled | boolean | Whether job is active |
| notify | boolean | Whether to send notifications |
| createdAtMs | number | Creation timestamp (ms) |
| updatedAtMs | number | Last update timestamp (ms) |
| schedule | CronSchedule | Schedule configuration |
| sessionTarget | "main" \| "isolated" | Session target mode |
| wakeMode | "next-heartbeat" \| "now" | Agent wake strategy |
| payload | CronPayload | Job payload (message, model, etc.) |
| delivery | CronDelivery? | Delivery configuration |
| state | CronJobState | Current runtime state |

**Nested: CronSchedule**

| Field | Type | Description |
|-------|------|-------------|
| kind | "cron" \| "at" \| "every" | Schedule type |
| expr | string? | Cron expression (when kind=cron) |
| tz | string? | Timezone |
| at | string? | Specific time (when kind=at) |
| everyMs | number? | Interval (when kind=every) |
| staggerMs | number? | Stagger offset |

**Nested: CronPayload**

| Field | Type | Description |
|-------|------|-------------|
| kind | "agentTurn" \| "systemEvent" | Payload type |
| message | string | Job message/prompt |
| model | string? | Model override |
| thinking | string? | Thinking level override |
| timeoutSeconds | number? | Execution timeout |

**Nested: CronDelivery**

| Field | Type | Description |
|-------|------|-------------|
| mode | "none" \| "announce" \| "webhook" | Delivery mode |
| channel | string? | Target channel |
| to | string? | Target recipient |
| bestEffort | boolean? | Whether delivery is best-effort |

**Nested: CronJobState**

| Field | Type | Description |
|-------|------|-------------|
| nextRunAtMs | number? | Next scheduled run (ms) |
| lastRunAtMs | number? | Last run timestamp (ms) |
| lastStatus | "ok" \| "error" \| "timeout"? | Last run result |
| lastDurationMs | number? | Last run duration (ms) |
| consecutiveErrors | number? | Error streak count |
| lastError | string \| null? | Last error message |

**Relationships**:
- Belongs to Agent (via `agentId`)
- Has many CronRunLogEntries (via `cron.runs`)

---

### CronRunLogEntry

**Source**: `cron.runs` RPC
**Mutability**: Read-only

| Field | Type | Description |
|-------|------|-------------|
| ts | number | Run timestamp (ms) |
| jobId | string | Parent job ID |
| action | "finished" | Log action type |
| status | string? | Run status |
| error | string? | Error message |
| summary | string? | Run summary |
| sessionId | string? | Session created |
| sessionKey | string? | Session key created |
| runAtMs | number? | Scheduled run time (ms) |
| durationMs | number? | Run duration (ms) |
| nextRunAtMs | number? | Next run after this one (ms) |

**Relationships**:
- Belongs to CronJob (via `jobId`)

---

### GatewayEvent

**Source**: Gateway WebSocket event stream
**Mutability**: Read-only (received, not sent)

| Field | Type | Description |
|-------|------|-------------|
| event | string | Event name (dot notation) |
| payload | unknown | Event-specific payload |
| seq | number? | Sequence number |
| stateVersion | { presence: number; health: number }? | State version counters |

**Known event types** (19 total, dot notation):

| Event | Payload Type | Description |
|-------|-------------|-------------|
| tick | { ts: number } | Periodic heartbeat |
| health | unknown | Health status change |
| presence | PresenceEntry | Client connect/disconnect |
| cron | CronRunLogEntry | Cron job completed |
| chat | ChatEvent | Chat message delta/final |
| agent | AgentEvent | Agent lifecycle event |
| shutdown | { reason, restartExpectedMs? } | Gateway shutting down |
| exec.approval.requested | unknown | Tool approval needed |
| exec.approval.resolved | unknown | Tool approval resolved |
| update.available | { currentVersion, latestVersion, channel } | Update available |

---

## Dashboard-Owned Entities (Phase 5 — SQLite)

These tables store historical snapshots derived from gateway data. They are
NOT authoritative — the gateway is always the source of truth for live state.

### cron_runs (historical)

| Column | Type | Description |
|--------|------|-------------|
| id | integer (PK, auto) | Row ID |
| jobId | text | Job ID (from CronRunLogEntry) |
| timestamp | integer | Run timestamp (ms) |
| status | text | ok / error / timeout |
| durationMs | integer? | Run duration |
| error | text? | Error message |
| sessionKey | text? | Session created |

**Index**: `(jobId, timestamp)`

### health_snapshots (historical)

| Column | Type | Description |
|--------|------|-------------|
| id | integer (PK, auto) | Row ID |
| timestamp | integer | Snapshot timestamp (ms) |
| data | text (JSON) | Full health payload |

**Index**: `(timestamp)`

### token_usage (historical)

| Column | Type | Description |
|--------|------|-------------|
| id | integer (PK, auto) | Row ID |
| sessionKey | text | Session key |
| model | text | Model used |
| inputTokens | integer | Input tokens |
| outputTokens | integer | Output tokens |
| timestamp | integer | Usage timestamp (ms) |

**Index**: `(sessionKey)`, `(model, timestamp)`

### activity_events (historical)

| Column | Type | Description |
|--------|------|-------------|
| id | integer (PK, auto) | Row ID |
| eventType | text | Event name (dot notation) |
| agentId | text? | Related agent |
| payload | text (JSON) | Event payload |
| timestamp | integer | Event timestamp (ms) |
| severity | text | info / warning / error |

**Index**: `(eventType, timestamp)`, `(agentId, timestamp)`

**Retention**: All SQLite tables pruned to 90 days.

---

## Entity Relationship Summary

```
Agent 1──* Session
Agent 1──* CronJob
CronJob 1──* CronRunLogEntry
Session ?──1 Session (spawnedBy — cross-agent orchestration)
Agent *──* Channel (binding)
GatewayEvent → (in-memory buffer) → activity_events (Phase 5)
```
