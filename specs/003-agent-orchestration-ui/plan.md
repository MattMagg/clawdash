# Implementation Plan: [FEATURE]

**Branch**: `[###-feature-name]` | **Date**: [DATE] | **Spec**: [link]
**Input**: Feature specification from `/specs/[###-feature-name]/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

Transition Claw Dash from a linear chatbot interface into a deep Agent Orchestration Environment. This requires parsing complex back-end operations (tool use, sub-agent delegation, and heavy reasoning) and rendering them as dedicated, interactive UI components (like `<SubAgentDelegationBlock>` and `<ToolExecutionCard>`) rather than monolithic text strings, accompanied by an active right-hand context panel.

## Technical Context

**Language/Version**: TypeScript / Node.js
**Primary Dependencies**: Next.js (App Router), React, `lucide-react`, `shadcn/ui`, Tailwind CSS, `zod`, `trpc`, `@xyflow/react`
**Storage**: N/A (State is streamed from WebSocket; SQLite phase is deferred)
**Testing**: Jest / Component Tests
**Target Platform**: Web Browser / Localhost Dashboard (Port 3939)
**Project Type**: Next.js Fullstack Web Application
**Performance Goals**: Render chat histories containing 1,000+ tool call blocks smoothly without jank.
**Constraints**: Must run entirely locally without external APIs. Must strictly adhere to the `src/lib/gateway/types.ts` schemas.
**Scale/Scope**: 5+ new intricate UI components added to the core reading experience of the session transcript.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Gateway-First Data Access**: PASS. The UI will parse events streamed through the existing tRPC `chatHistory` and `session.events` routes. No new file reads are proposed.
- **II. Progressive Disclosure**: PASS (and enhanced). Complex agent chains-of-thought and tool payloads will be hidden inside collapsible accordions/cards, disclosing deep details only when clicked.
- **III. Attention-First UI**: PASS. The timeline focuses on primary agent results, suppressing the noise of sub-agent busywork unless deliberately expanded.
- **IV. Local-Only**: PASS. All new components are standard React/Tailwind. No external CDNs or APIs introduced.
- **V. Read-First MVP**: PASS. This UI upgrade is fully read-only observation. (The HITL Approval card does include a mutation, but only after properly rendering the read state).
- **VI. Protocol Fidelity**: PASS. Data parsing is predicated entirely on intercepting existing valid schema properties.

## Project Structure

### Documentation (this feature)

```text
specs/003-agent-orchestration-ui/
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
│   └── sessions/
│       └── [key]/
│           └── page.tsx
├── components/
│   └── sessions/
│       ├── transcript.tsx
│       ├── session-workspace.tsx
│       └── orchestration/       # NEW: Component Library
│           ├── deep-thought-block.tsx
│           ├── tool-execution-card.tsx
│           ├── sub-agent-delegation-block.tsx
│           └── hitl-approval-card.tsx
└── lib/
    └── normalize-content.ts     # UPDATED: Event routing/parsing logic
```

**Structure Decision**: A single-project Next.js web application layout. We extend the existing domain folder (`src/components/sessions`) with a new `orchestration` subdirectory to encapsulate the complex new visual components, keeping the parent directory uncluttered.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| [e.g., 4th project] | [current need] | [why 3 projects insufficient] |
| [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient] |
