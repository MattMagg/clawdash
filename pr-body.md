# Agent Orchestration UI

## Overview
This PR implements the core orchestration UI features defined in `specs/003-agent-orchestration-ui`. It upgrades the Claw Dash application from a linear text interface to a robust, orchestration-aware command center capable of tracing tool executions, delegation, deep reasoning, and approval states.

## Key Additions
### Orchestration Components
*   **`<SubAgentDelegationBlock>`**: Visually tracks and scopes recursive agent handoffs.
*   **`<DeepThoughtBlock>`**: Formats extended agent reasoning streams in an accordion component.
*   **`<ToolExecutionCard>`**: Surfaces tool executions, inputs, and results.
*   **`<HitlApprovalCard>`**: Provides interactivity mapping for gateway human-in-the-loop approvals.
### Core Logistics & State
*   Introduced `ParsedEvent` domain models and AST/regex payload mappers inside `normalize-content.ts`.
*   Refactored the core `transcript.tsx` message loop to render `ParsedEvent` arrays.
*   Implemented an `ActiveContextPanel` to natively derive executing operations and active sub-agents directly from streaming history inputs.

## Refactors
*   Removed the standalone `session-list` pane in favor of a cohesive, slide-out global `SessionSidebar` navigation architecture.
*   Upgraded empty states and topology panel nodes with premium glassmorphism bounds and unified typography.
