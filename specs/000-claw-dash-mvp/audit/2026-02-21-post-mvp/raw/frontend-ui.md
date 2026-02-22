# Frontend/UI Raw Findings

## Scope
- `src/app/**`
- `src/components/**`

## Findings

1. High | Frontend/UI
- Evidence: `/Users/matthewmaggio/claw-dash/src/app/sessions/page.tsx:8-47`
- Evidence: `/Users/matthewmaggio/claw-dash/src/components/sessions/session-workspace.tsx:52-115`
- Issue: no visible UI action to start/create a new session from dashboard screens.
- Impact: operators can inspect existing sessions but cannot initiate core session workflows from this UI.

2. High | Frontend/UI
- Evidence: `/Users/matthewmaggio/claw-dash/src/components/sessions/controls-bar.tsx:28`
- Evidence: `/Users/matthewmaggio/claw-dash/src/components/sessions/controls-bar.tsx:79-113`
- Evidence: `/Users/matthewmaggio/claw-dash/specs/001-claw-dash-mvp/spec.md:221`
- Issue: `canPatch` is computed for `sessions.patch`, but no patch/model/thinking controls are rendered.
- Impact: session config mutation path required by spec acceptance criteria is not available to users.

3. High | Frontend/UI
- Evidence: `/Users/matthewmaggio/claw-dash/src/components/cron/status-grid.tsx:254-288`
- Evidence: `/Users/matthewmaggio/claw-dash/specs/001-claw-dash-mvp/spec.md:366-368`
- Issue: cron mutation controls are gated only by offline state, not by per-method capability presence.
- Impact: buttons can remain enabled even when method capability is absent.

4. Medium | Frontend/UI
- Evidence: `/Users/matthewmaggio/claw-dash/src/components/sessions/session-list.tsx:74-101`
- Evidence: `/Users/matthewmaggio/claw-dash/src/components/sessions/session-list.tsx:143-150`
- Evidence: `/Users/matthewmaggio/claw-dash/specs/001-claw-dash-mvp/spec.md:91-93`
- Issue: session list omits required Agent/Status columns and does not provide explicit status/origin filter controls.
- Impact: operator cannot perform the intended filtering/overview interaction from the spec.

5. Medium | Frontend/UI
- Evidence: `/Users/matthewmaggio/claw-dash/src/components/command-palette.tsx:61-65`
- Evidence (runtime shape): `cron.list` returns `{ jobs: [...] }`.
- Issue: command palette treats cron data as array directly instead of unwrapping `.jobs`.
- Impact: cron items are not surfaced in palette results.

6. Medium | Frontend/UI
- Evidence: `/Users/matthewmaggio/claw-dash/src/components/command-palette.tsx:96`
- Evidence: `/Users/matthewmaggio/claw-dash/src/components/command-palette.tsx:131`
- Evidence: `/Users/matthewmaggio/claw-dash/src/app/sessions/page.tsx:1-48`
- Evidence: `/Users/matthewmaggio/claw-dash/src/app/cron/page.tsx:1-88`
- Issue: palette navigates to query-string deep links (`?agent=`, `?job=`), but destination pages do not read search params.
- Impact: keyboard navigation intent is not honored.

7. Low | Frontend/UI
- Evidence: `/Users/matthewmaggio/claw-dash/src/components/home/recent-alerts.tsx:30-44`
- Issue: Recent Alerts tile is static placeholder (`alerts: never[]`).
- Impact: alert-focused home signal is absent despite UI affordance.
