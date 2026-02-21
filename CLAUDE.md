# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

Claw Dash is a local dashboard for [OpenClaw](https://github.com/openclaw), an AI gateway. It connects to the OpenClaw gateway over WebSocket, proxies RPC calls through a tRPC layer, and renders a real-time operator UI for managing agents, sessions, cron jobs, and system health.

## Commands

```bash
npm run dev       # Start dev server on :3939 (uses tsx to run custom server.ts)
npm run build     # Next.js production build
npm run lint      # ESLint (eslint-config-next with core-web-vitals + typescript)
npm run probe     # Validate gateway connectivity (standalone WebSocket handshake + RPC test)
```

There is no test runner configured. The single test file (`src/lib/gateway/__tests__/client.test.ts`) is an integration test that requires a running OpenClaw gateway.

## Architecture

### Data Flow

```
OpenClaw Gateway (ws://127.0.0.1:18789)
        │
        ▼
  GatewayClient (src/lib/gateway/client.ts)  ← singleton via globalThis
        │
        ├──▶ EventCollector (src/lib/collector/)  ← in-memory ring buffer (1000 events)
        │
        ▼
  tRPC Context (src/server/trpc.ts)  ← injects gateway into every procedure
        │
        ▼
  tRPC Routers (src/server/routers/)  ← thin wrappers around gateway RPC
        │
        ▼
  /api/trpc route (fetch adapter)
        │
        ▼
  TRPCReactProvider (src/lib/trpc/react.tsx)  ← httpBatchLink, 5s refetchInterval
        │
        ▼
  React Components (src/components/)
```

### Custom Server

`server.ts` boots a custom HTTP server (not the default `next dev`). It initializes the gateway singleton and event collector before accepting requests, then feeds all gateway events into the collector. Port defaults to `3939` via `CLAW_DASH_PORT`.

### Gateway Client

`src/lib/gateway/client.ts` — WebSocket client implementing OpenClaw Protocol v3. Key behaviors:
- Handshake sends a `connect` RequestFrame (not raw params) with client ID `openclaw-control-ui`
- Requires `Origin: http://localhost:3939` header for auth bypass on loopback
- Auto-reconnects with exponential backoff (1s → 30s max)
- Singleton attached to `globalThis` to survive Next.js Fast Refresh
- Typed convenience methods (`agentsList()`, `sessionsList()`, `chatSend()`, etc.) wrap the generic `request()` RPC
- Token resolved from `OPENCLAW_GATEWAY_TOKEN` env var or `~/.openclaw/.env` (`GATEWAY_AUTH_TOKEN`)
- **`chat.inject` and `sessions.usage` do NOT exist** as gateway methods — this is documented in the client

### tRPC Layer

- `src/server/trpc.ts` — creates context with gateway singleton
- `src/server/routers/_app.ts` — merges four sub-routers: `system`, `agents`, `sessions`, `cron`
- Routers are thin pass-throughs to `GatewayClient` methods with Zod input validation
- `sessions.usage` is computed server-side from `sessions.list` metadata (no gateway method exists)
- Activity events come from the in-memory `EventCollector`, not from a gateway RPC
- Client uses `@trpc/tanstack-react-query` with `createTRPCContext` pattern (not the older `createTRPCReact`)

### UI Layer

- Dark theme only (`html.dark`, zinc-950 background)
- shadcn/ui components in `src/components/ui/` — installed via the `shadcn` CLI
- Topology graph uses `@xyflow/react` (`src/components/topology/`)
- Command palette via `cmdk` (`src/components/command-palette.tsx`)
- Layout: fixed sidebar + topbar + scrollable main content area
- Path alias: `@/*` maps to `./src/*`

### Pages (App Router)

| Route | Page |
|-------|------|
| `/` | Dashboard home — health cards, topology graph, active sessions, recent alerts |
| `/sessions` | Session list |
| `/sessions/[key]` | Session detail workspace |
| `/activity` | Event feed with filters |
| `/cron` | Cron job management |
| `/system` | System config, models, channels, skills, exec approvals, gateway diagnostics |

### Gateway Event Types

The collector classifies events by severity (info/warning/error) and filters noise by default. Key events: `chat`, `cron`, `health`, `presence`, `tick`, `shutdown`, `exec.approval.requested`, `exec.approval.resolved`, `update.available`, `agent`. Hidden by default: `tick`, `presence`.

## Conventions

- All gateway response types are defined in `src/lib/gateway/types.ts` — extend there when adding new RPC methods
- New tRPC procedures should follow the existing pattern: Zod input → `ctx.gateway.methodName()` pass-through
- Use `useTRPC()` hook (from `src/lib/trpc/react.tsx`) to get typed tRPC client in components
- Query pattern: `useQuery(trpc.router.procedure.queryOptions(input))`
- Mutation pattern: `useMutation(trpc.router.procedure.mutationOptions())`
- Gateway data shapes are often loosely typed (`unknown`) — cast defensively in components as the gateway schema evolves

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->
