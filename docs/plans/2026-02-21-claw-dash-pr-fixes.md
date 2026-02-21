# Implementation Plan: PR Review Fixes (Codex)

**Date**: 2026-02-21

## Goal
Address the two valid architectural feedback points raised by the automated Codex review on Pull Request #1. 

## Scope Assessment

**Direct Requests:**
1. Fix `recent-alerts.tsx` so it accurately displays both warnings and errors (currently it only fetches errors from the server).
2. Fix `session-list.tsx` so the agent filter properly syncs when the `?agent=` URL parameter changes (currently it only reads the URL parameter on the initial mount).

**Investigation Findings:**
- **Alerts**: The `system.activity` tRPC input schema explicitly types `severity` as `z.string().optional()`. It does not support an array of severities. To display both warnings and errors, we must drop the exact `severity` match in the query, increase the fetched `limit` to ensure we capture enough events mixed with standard "info" traffic, and rely on the existing client-side `filter` for rendering.
- **Sessions**: Deep-linking to `/sessions?agent=X` while already on the page fails because `useState(initialAgentFilter)` ignores prop updates. A basic `useEffect` hook to synchronize the prop into the local state resolves this perfectly.

## Proposed Changes

### UI Components

#### [MODIFY] `src/components/home/recent-alerts.tsx`
- Remove `severity: "error"` from the `trpc.system.activity.queryOptions` input.
- Increase the `limit` from `10` to `50` to ensure enough events are fetched to find recent errors/warnings even amidst a high volume of info-level traffic.

#### [MODIFY] `src/components/sessions/session-list.tsx`
- Add a `useEffect` hook that listens to changes on `initialAgentFilter`.
- When `initialAgentFilter` changes, call `setAgentFilter(initialAgentFilter ?? "all")` and `setPage(0)` to reset pagination.

## Verification Plan

### Automated Checks
- Run `npm run lint` to ensure no unused dependencies or rules were broken by adding the `useEffect` hook.
- Run `npm run build` to verify the Next.js production build succeeds.

### Manual Verification
- N/A - The automated checks are sufficient for these localized React state and query changes.
