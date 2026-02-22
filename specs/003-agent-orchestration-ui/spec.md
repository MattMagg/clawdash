# Feature Specification: Agent Orchestration UI

**Feature Branch**: `003-agent-orchestration-ui`  
**Created**: 2026-02-22  
**Status**: Draft  
**Input**: User description: "what about visibility of orchestration like being about to see when the agent deploys sub agents or agent teams like claude code?"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Inspecting Multi-Agent Workflows (Priority: P1)

As a power user orchestrating complex AI tasks, I need visual confirmation when a primary agent delegates work to a specialized sub-agent (e.g., a "Researcher" or "Coder"), so I can understand which "teammate" is currently executing my request and track parallel progress.

**Why this priority**: Without this visibility, multi-agent orchestrations appear as a confusing, monolithic wall of text from a single source, obscuring the true architecture of the system.

**Independent Test**: Can be fully tested by triggering an agent that natively spawns a sub-agent and verifying that the UI creates a distinct, nested visual block for the sub-agent's activities.

**Acceptance Scenarios**:

1. **Given** a chat session is active, **When** the primary agent delegates a task to a sub-agent, **Then** the UI must inject a clearly delineated block identifying the new agent's role/avatar.
2. **Given** a sub-agent block is active, **When** the sub-agent finishes its task, **Then** the block should visually cap off, summarizing the handback payload, and resume the primary agent's execution thread.

---

### User Story 2 - Comprehending Agent Thought Processes (Priority: P1)

As a user running advanced reasoning models, I want to understand *why* the agent chose a specific action without having my entire chat log flooded by thousands of words of internal "chain-of-thought" monologue.

**Why this priority**: Heavy reasoning models produce unreadable volumes of text. We must balance transparency with cleanliness.

**Independent Test**: Can be fully tested by sending a prompt that generates a `<think>` block and verifying it is rendered as a clean, collapsible UI element rather than a raw text paragraph.

**Acceptance Scenarios**:

1. **Given** the agent begins streaming an internal thought process, **When** rendering the message, **Then** the content is contained within a "Thinking..." accordion.
2. **Given** a completed thought block, **When** the user clicks the accordion, **Then** it expands to reveal the full reasoning trace.

---

### User Story 3 - Monitoring Tool Execution (Priority: P2)

As a developer using the dashboard, I need to see exactly when an agent is using an external tool (like running a shell command or searching the web) and what the result was, separated from standard conversational text.

**Why this priority**: Raw JSON tool calls are difficult to read and look unprofessional. Dedicated tool cards build trust that the agent is actually performing work.

**Independent Test**: Can be fully tested by asking the agent to search the web or edit a file, and verifying a unique UI card represents the action.

**Acceptance Scenarios**:

1. **Given** an agent triggers a tool, **When** the event is received, **Then** a compact card appears showing the tool's name and a "loading" state.
2. **Given** a completed tool call, **When** the user inspects the card, **Then** they can view the success/fail status and optionally expand it to see the raw input/output.

---

### Edge Cases

- What happens when a sub-agent delegates to *another* sub-agent (nested deeper than level 1)?
- How does the system handle a tool execution that crashes or times out before returning a result?

## Clarifications
### Session 2026-02-22
- Q: If a primary agent spins up two sub-agents that run simultaneously, how should their streaming events be ordered visually in the transcript timeline? → A: Strict chronological interweaving. Events are rendered exactly as they arrive to maintain absolute truth of the execution stream.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST parse the incoming message stream to distinguish between standard text, tool executions, internal thought blocks, and agent delegations.
- **FR-002**: System MUST render "thought" processes as collapsible UI elements that default to a closed/minimized state.
- **FR-003**: System MUST display tool executions as discrete UI cards indicating the tool name and current status (pending/success/error).
- **FR-004**: System MUST visually bracket operations performed by a sub-agent under a parent container that identifies the sub-agent's name or role.
- **FR-005**: Users MUST be able to expand tool execution cards to inspect the raw input variables and returned output payloads.
- **FR-006**: System MUST handle the UI safely if an unrecognized event schema is received from the server by displaying a generic "Raw Event" card containing the stringified JSON payload, ensuring no data is lost while maintaining layout stability.

### Key Entities 

- **Transript Event**: The unified data structure representing a single item in the timeline (can be a standard message, a thought block, a tool call, or a delegation boundary).
- **Agent Identity**: The metadata block defining the avatar, name, and role of whichever entity (primary or sub-agent) is currently executing.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of raw `<think>` or reasoning blocks are successfully intercepted and hidden behind collapsible accordions by default.
- **SC-002**: Users can visually trace multi-agent handoffs without needing to inspect the raw websocket payloads.
- **SC-003**: Tool executions (e.g., bash commands, file edits) are encapsulated in dedicated UI cards rather than polluting the markdown text renderer.
- **SC-004**: The UI does not crash or break layout when processing chat histories containing thousands of tool calls or deeply nested sub-agent workflows.
