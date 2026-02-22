# Repository Guidelines

Welcome to the **Claw Dash** repository. This is a Next.js App Router-based application serving as the unified control plane for OpenClaw.

## Project Structure & Module Organization

- `src/app/` — Next.js App Router pages, layouts, and API routes.
- `src/components/` — UI components built with Shadcn/Tailwind, grouped by domain (e.g., `topology`, `system`, `activity`).
- `src/lib/` — Core application logic including the OpenClaw `gateway` client, `trpc`, and `db`.
- `src/server/` — Backend tRPC routers mapping dashboard requests to gateway methods.
- `specs/` — Detailed specifications (MVP, Post-MVP) and living audit documents.
- `scripts/` — Utility scripts (e.g., the `gateway-probe.ts` connectivity test).

## Build, Test, and Development Commands

- `npm run dev` — Starts the Next.js development server and establishes the WebSocket connection to the OpenClaw gateway concurrently.
- `npm run build` — Creates an optimized production build of the Next.js application.
- `npm run start` — Runs the production server (`NODE_ENV=production node server.js`).
- `npm run lint` — Runs ESLint to identify code formatting and quality issues.
- `npm run probe` — Runs the `gateway-probe.ts` script to test connectivity and handshake negotiation with the OpenClaw gateway.

## Coding Style & Naming Conventions

- **Language:** TypeScript and React.
- **Components:** Use `PascalCase` for React components and name files using `kebab-case.tsx` (e.g., `gateway-diagnostics.tsx`).
- **Styling:** Use Tailwind CSS utility classes and `shadcn/ui` foundation. Avoid raw `style` attributes where possible. Favor premium micro-interactions (e.g., `ring-inset`, `hover:bg-zinc-800/50`) over harsh shadows in dark mode.
- **Empty & Error States:** Use the `EmptyState` component (with Lucide icons) for map/filter empty results instead of plain text.
- **Code & Payloads:** Use the `CodeBlock` component (via `react-syntax-highlighter`) for rendering JSON configurations or raw string payloads instead of basic `<pre>` tags.
- **State & Routing:** Rely on `@tanstack/react-query` and `@trpc/react-query` for API fetching and server state synchronization.
- **Gateway Methods:** Use **dot notation** explicitly, e.g., `agents.list` instead of `agents:list`.

## Testing Guidelines

- Keep tests alongside their respective modules in `__tests__/` directories (e.g., `src/lib/gateway/__tests__/client.test.ts`).
- Use the `.test.ts` or `.test.tsx` suffix.
- When making substantial logic upgrades (especially within `src/lib/`), provide automated tests to ensure correctness and prevent regressions.

## Commit & Pull Request Guidelines

- **Commits:** Use [Conventional Commits](https://www.conventionalcommits.org/); format descriptions like `feat(dashboard): ...` or `docs: ...`. Commits are historical artifacts—always explain the **WHY** behind the changes in the commit body.
- **Atomic Commits:** Prefer logically grouped atomic commits. Use the `[/atomic-commit]` workflow for structuring comprehensive commit summaries.
- **Pull Requests:** Provide clear descriptions of the problem being solved, reference relevant spec files (e.g., `specs/001-claw-dash-mvp`), and include before/after visual examples for UI modifications.
