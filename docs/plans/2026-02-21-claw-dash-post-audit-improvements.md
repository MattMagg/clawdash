# Claw Dash: Post-Audit Improvement Analysis

**Date**: 2026-02-21  
**Context**: A review of the dashboard architecture and MVP implementation to identify high-impact improvements beyond the immediate scope of the recent comprehensive audit.

These improvements are completely distinct from the 32 findings in `consolidated-audit.md` and focus on scalability, maintainability, and advanced user experience (Post-MVP).

---

## 1. Testing Infrastructure & CI/CD (Critical Developer Experience)
**Observation**: The `package.json` contains no unit or end-to-end testing frameworks.
- **Improvement A**: Introduce **Vitest** for unit testing utility functions (like the newly added `unwrap.ts` and `normalize-content.ts` from the audit fixes) to prevent regressions on data shape normalization.
- **Improvement B**: Introduce **Playwright** for E2E testing. Given the heavy reliance on WebSocket data from the gateway, Playwright can be used to mock the WS connection and test complex UI states (e.g., rendering the topology graph, simulating chron job failures).
- **Improvement C**: Setup **Husky** + **lint-staged** to enforce `eslint` and `tsc --noEmit` on every commit.

## 2. Architecture & State Management (Performance & Scalability)
**Observation**: The initial audit plan indicates reliance on HTTP polling (e.g., `refetchInterval: 5000` for health queries).
- **Improvement A**: Migrate real-time data fully to **tRPC Subscriptions (WebSocket)**. Continuous polling puts unnecessary overhead on the gateway and React query client. Transitioning to event-driven push architectures via `trpc.subscription` will make the UI instantly responsive to OpenClaw gateway events.
- **Improvement B**: Implement **Offline-First Caching**. If the gateway drops, the dashboard should rely on an internal IndexedDB cache (via TanStack Query's Persist function) to display the last known state rather than clearing critical reads.
- **Improvement C**: Use **Zustand** sparsely for global UI state (like sidebar toggle state, global filters, command palette triggers) to avoid prop-drilling or Next.js Context overhead in complex layouts.

## 3. UI/UX Polish (Operator Experience)
**Observation**: The MVP meets the requirement of rendering the data, but an operator control plane needs superior ergonomy.
- **Improvement A**: **Rich Topology Animations**. The `@xyflow/react` topology graph should have animated edges (using the `<AnimatedEdge>` pattern) that trigger visually when a `chat.message` or `cron.run` event flows between an agent and its target.
- **Improvement B**: **Command Palette Enhancements**. Make `cmdk` (already installed) the primary navigation vector. Operators should be able to press `Cmd+K` and type "> run database-cleanup" to trigger a cron job instantly, rather than clicking through the UI.
- **Improvement C**: **Persistent View Preferences**. Store table sort states, column visibility, and specific filter permutations (e.g., "Only show Error severity on Activity feed") in `localStorage` or URL query params (partially addressed by T10, but should be expanded platform-wide).

## 4. Post-MVP Operational Features (Functionality)
- **Improvement A**: **Historical Log Analytics Pipeline**. Currently, the Node gateway acts as the source of truth for runtime, but it does not store infinite history. The dashboard should eventually ship with a lightweight local data store (e.g., local SQLite/Turso) to persist historical cron logs and session transcripts for auditing purposes.
- **Improvement B**: **Multi-Gateway Support**. Operators managing staging vs production OpenClaw instances will want to switch environments seamlessly without stopping the dashboard server. Support an environment switcher dropdown that re-initializes the WS client with a different token/URL.
- **Improvement C**: **Authentication / RBAC**. Currently, the dashboard assumes the local operator is supreme. If eventually hosted on a local network for a small team, standard NextAuth.js implementation for Role-Based Access Control (RBAC) should be introduced to gate sensitive mutation methods.
