# Runtime/Execution Raw Findings

## Scope
- app startup/build/lint and route/API reachability checks

## Findings

1. Critical | Runtime
- Evidence: `/Users/matthewmaggio/claw-dash/package.json:8`
- Evidence (command): `npm run start` fails with `Cannot find module '/Users/matthewmaggio/claw-dash/server.js'`.
- Issue: production start script points to non-existent `server.js` file.
- Impact: production-mode launch path is broken.

2. Medium | Runtime/Quality
- Evidence (command): `npm run lint` reports 1 error + 3 warnings.
- File refs:
  - `/Users/matthewmaggio/claw-dash/src/lib/gateway/__tests__/client.test.ts:35` (`no-explicit-any` error)
  - `/Users/matthewmaggio/claw-dash/scripts/gateway-probe.ts:202` (unused var warning)
  - `/Users/matthewmaggio/claw-dash/src/components/home/recent-alerts.tsx:4` (unused import warning)
  - `/Users/matthewmaggio/claw-dash/src/components/sessions/controls-bar.tsx:28` (unused var warning)
- Issue: lint baseline is not clean.
- Impact: CI/quality gate failure risk.

3. Verified Runtime Positives (context)
- `npm run build` completes successfully.
- HTTP checks return `200` for `/`, `/sessions`, `/cron`, `/activity`, `/system`.
- `/api/trpc/system.health` and `/api/trpc/sessions.list` return data.
