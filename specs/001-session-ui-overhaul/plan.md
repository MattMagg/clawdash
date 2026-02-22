# Implementation Plan: [FEATURE]

**Branch**: `[###-feature-name]` | **Date**: [DATE] | **Spec**: [link]
**Input**: Feature specification from `/specs/[###-feature-name]/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

Implement progressive streaming and a unified composer for the active session UI, replacing batch-polling with Server-Sent Events (SSE) from the gateway. The UI will gracefully handle all payload types (eradicating unhandled error boundaries) and permit mid-session adjustments to models, thinking levels, and attachments.

**Language/Version**: TypeScript, React, Next.js (App Router)
**Primary Dependencies**: tRPC v11, @tanstack/react-query, shadcn/ui, Tailwind CSS
**Storage**: N/A for this feature (Client-side state + Gateway events)
**Testing**: Manual component verification and integration testing
**Target Platform**: Local Developer Machine (Web Browser)
**Project Type**: Next.js Web Application / Dashboard Control Plane
**Performance Goals**: <500ms initial rendering for streaming chunks
**Constraints**: Local-only, must use gateway WebSocket API, single node process
**Scale/Scope**: Single operator, real-time streaming constraints

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Gateway-First Data Access**: PASS. All real-time streaming data flows exclusively from the OpenClaw gateway WebSocket API. An SSE bridge will forward these events to the client.
- **II. Progressive Disclosure**: PASS. The session workspace is the drill-in Detail Level 3.
- **III. Attention-First UI**: PASS. We are removing glaring red error boundaries for unhandled payloads, keeping the interface clean and quiet.
- **IV. Local-Only**: PASS. No external SaaS or remote endpoints are introduced.
- **V. Read-First MVP**: PASS. Streaming is a read-only observation upgrade.
- **VI. Protocol Fidelity**: PASS. Data streams rely on standard `chat` events emitted by the gateway with `state: "delta"` and `state: "final"`.

## Project Structure

### Documentation (this feature)

```text
specs/[###-feature]/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── api/sessions/[key]/stream/route.ts
│   └── sessions/[key]/page.tsx
├── components/
│   ├── sessions/composer.tsx
│   ├── sessions/transcript.tsx
│   └── sessions/orchestration/
├── hooks/
│   └── use-session-stream.ts
├── lib/
│   ├── chat-stream-broker.ts
│   └── normalize-content.ts
└── server/
    └── server.ts
```

**Structure Decision**: A Next.js App Router structure with localized feature components under `src/components/sessions`. An SSE API route bridge (`api/sessions/[key]/stream`) connects the UI to the underlying server broker (`lib/chat-stream-broker`) which listens to the gateway.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| [e.g., 4th project] | [current need] | [why 3 projects insufficient] |
| [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient] |
