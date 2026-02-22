# Claw Dash

Claw Dash is a Next.js App Router-based application serving as the unified control plane for **OpenClaw**. It provides a premium, interactive dashboard to monitor, manage, and configure your OpenClaw agents and gateway.

## Features

- **Unified Control Plane:** Centrally manage all operations and states within your OpenClaw environment.
- **Premium UI:** Built with Tailwind CSS and Shadcn UI, featuring modern aesthetics, smooth gradients, and micro-interactions designed for dark mode.
- **Real-time Synchronization:** Leverages `@tanstack/react-query` and `@trpc/react-query` to stay up-to-date with server state.
- **WebSocket Gateway Connection:** Connects instantly to the OpenClaw gateway for real-time telemetry and control.

## Project Structure

- `src/app/` — Next.js App Router pages, layouts, and API routes.
- `src/components/` — UI components grouped by domain (e.g., `topology`, `system`, `activity`).
- `src/lib/` — Core application logic including the OpenClaw `gateway` client, tRPC definitions, and database connections.
- `src/server/` — Backend tRPC routers mapping dashboard requests to gateway methods.
- `specs/` — Detailed specifications and living audit documents.
- `scripts/` — Utility scripts for testing connectivity and executing tasks.

## Quick Start

### Prerequisites

- Node.js (v20+ recommended)
- OpenClaw gateway running locally or accessible via network

### Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the development server (this will also establish the WS connection to the OpenClaw gateway):
   ```bash
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Commands

- `npm run dev` — Starts the Next.js development server.
- `npm run build` — Creates an optimized production build.
- `npm run start` — Runs the production server (`NODE_ENV=production node server.js`).
- `npm run lint` — Runs ESLint to identify code formatting and quality issues.
- `npm run probe` — Runs the `gateway-probe.ts` script to test connectivity and handshake negotiation with the OpenClaw gateway.

## Development Guidelines

Reference the `GEMINI.md` and `CLAUDE.md` documents in the root of the repository for detailed architectural goals, prompt guidelines, and coding style constraints.

- **Components:** `PascalCase` components, `kebab-case.tsx` file names.
- **API Flow:** Use tRPC for API fetching, relying on standard `@tanstack/react-query` hooks to bridge OpenClaw gateway methods via dot-notation (e.g., `agents.list`).

---

*For detailed milestone breakdowns, refer to the files in the `specs/` directory.*
