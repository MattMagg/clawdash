# claw-dash Development Guidelines

Auto-generated from all feature plans. Last updated: 2026-02-21

## Active Technologies

- TypeScript 5.x (strict mode), Node.js 20+ + Next.js (latest stable, App Router), tRPC v11, @xyflow/react, shadcn/ui + Tailwind CSS, Tanstack Query, Zod, ws (001-claw-dash-mvp)

## Project Structure

```text
src/
├── app/          # Next.js App Router pages
├── server/       # tRPC server + routers
├── lib/
│   ├── gateway/  # OpenClaw WebSocket client
│   ├── trpc/     # tRPC client setup
│   ├── db/       # SQLite + Drizzle (Phase 5)
│   └── collector/ # Event collector (Phase 5)
└── components/   # React UI components
scripts/          # Gateway probe + utilities
server.ts         # Custom server entry point
```

## Commands

npm run dev       # Start dev server on :3939
npm run probe     # Validate gateway connectivity
npm run build     # Production build
npm test          # Run tests

## Code Style

TypeScript 5.x (strict mode), Node.js 20+: Follow standard conventions

## Recent Changes

- 001-claw-dash-mvp: Added TypeScript 5.x (strict mode), Node.js 20+ + Next.js (latest stable, App Router), tRPC v11, @xyflow/react, shadcn/ui + Tailwind CSS, Tanstack Query, Zod, ws

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->
