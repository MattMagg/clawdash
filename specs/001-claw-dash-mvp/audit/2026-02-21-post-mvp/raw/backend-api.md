# Backend/API Raw Findings

## Scope
- `src/server/**`
- `src/lib/gateway/**`
- gateway contract references in `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/*.ts`

## Findings

1. High | Backend/API
- Evidence: `/Users/matthewmaggio/claw-dash/src/server/routers/agents.ts:4-20`
- Evidence: `/Users/matthewmaggio/claw-dash/specs/001-claw-dash-mvp/contracts/agents.ts:34-37`
- Evidence (runtime): `GET /api/trpc/agents.files` returns `No procedure found on path "agents.files"`.
- Issue: `agents.files` procedure is missing from the tRPC router contract implemented in code.
- Impact: Agent workspace file-listing functionality is unavailable through the dashboard API.

2. Critical | Backend/API
- Evidence: `/Users/matthewmaggio/openclaw/src/gateway/protocol/schema/logs-chat.ts:34-43`
- Evidence: `/Users/matthewmaggio/claw-dash/src/server/routers/sessions.ts:106-116`
- Evidence: `/Users/matthewmaggio/claw-dash/src/lib/gateway/client.ts:296-301`
- Issue: Gateway `chat.send` schema requires `idempotencyKey`, but dashboard session send path does not supply one.
- Impact: Core human-in-the-loop send action is likely to fail at runtime validation.

3. High | Backend/API
- Evidence: `/Users/matthewmaggio/claw-dash/src/server/routers/cron.ts:28-45`
- Evidence: `/Users/matthewmaggio/claw-dash/src/server/routers/sessions.ts:105-140`
- Evidence: `/Users/matthewmaggio/claw-dash/specs/001-claw-dash-mvp/spec.md:366-368`
- Issue: mutation procedures are exposed without capability-aware guarding at the API layer.
- Impact: dashboard may attempt unsupported writes when gateway methods/scopes are unavailable.

4. Medium | Backend/API
- Evidence: `/Users/matthewmaggio/claw-dash/src/server/trpc.ts:4-7`
- Issue: tRPC context always pulls the singleton gateway but does not expose capability snapshots scoped per request.
- Impact: downstream routers/components rely on separate health polling, increasing coupling and inconsistent mutation gating.
