# Feature Specification: Claw Dash Session UI Overhaul

**Feature Branch**: `001-session-ui-overhaul`  
**Created**: 2026-02-22  
**Status**: Draft  
**Input**: User description: "start the speckit process for @[docs/session-ui-overhaul]"

## Clarifications

### Session 2026-02-22
- Q: What is the attachment file size limit? → A: 20MB limit with client-side validation (toast error)
- Q: How should the Active Context empty state look? → A: Premium illustration/icon with helper text explaining what appears here

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Real-time Streaming (Priority: P1)

Users staring at long-running agent tasks currently experience extended periods of silence before a response appears. This journey implements real-time incremental rendering so the user sees the agent's response generated character-by-character.

**Why this priority**: Essential to the feeling of a premium, responsive application. Users must never wonder if the agent is broken or working.

**Independent Test**: Can be fully tested by sending a prompt that generates a long response and observing the real-time character-by-character update in the UI without waiting for the final output.

**Acceptance Scenarios**:

1. **Given** a new or existing session, **When** the user sends a message that triggers a long response, **Then** the message bubble should appear immediately and text should stream in progressively.
2. **Given** a streaming run, **When** the real-time stream drops or fails, **Then** the UI gracefully falls back to periodic checking and eventually displays the final message without crashing.

---

### User Story 2 - Unified Composer Experience (Priority: P2)

Users currently lack mid-session control over the generative model, thinking levels, or file attachments, which are available during new session creation. This journey ports these capabilities to the active session composer.

**Why this priority**: Parity between session creation and session continuation is a core user experience tenet. Users should not have to start a new session just to switch to a deeper thinking model or attach a file.

**Independent Test**: Can be fully tested by overriding the model and thinking level mid-conversation, attaching a file, and verifying the platform processes the message with those specific parameters.

**Acceptance Scenarios**:

1. **Given** an active session, **When** a user selects a different model and thinking level before sending, **Then** the subsequent message uses these precise settings.
2. **Given** an active session, **When** the user drags and drops a file or clicks the attachment icon, **Then** the file visually appears as an attachment chip and is successfully submitted.
3. **Given** an actively streaming run, **When** the user clicks the Stop button, **Then** the generation is aborted and the UI reflects an aborted state.

---

### User Story 3 - Component Unification & Payload Handling (Priority: P2)

Currently, unrecognized payloads from the backend yield glaring red error boundaries. This journey ensures all recognized components (tool calls, thinking, delegations) are cleanly styled and all unrecognized payloads fall back gracefully without breaking the user interface.

**Why this priority**: "Operator-grade density" and "Zero unhandled payloads" are guiding design principles. A premium tool cannot present raw JSON error boundaries in normal operation.

**Independent Test**: Fully testable by simulating all known and unknown event types and verifying no visual error boundaries emerge in the application interface.

**Acceptance Scenarios**:

1. **Given** a formatted response containing a `thinking` block, **When** rendered, **Then** it appears as a distinct, polished component (e.g., a collapsible section).
2. **Given** an unknown payload type from the backend, **When** rendered, **Then** it gracefully displays a generic fallback component or ignores it safely.
3. **Given** internal routing tags like `[[reply_to_current]]` in the data stream, **When** rendered, **Then** these tags are entirely stripped and invisible to the user.

---

### User Story 4 - Polished UI Chrome & Metadata (Priority: P3)

The application sidebar and session header currently display raw backend database keys when friendly titles are undefined. Messages lack action buttons and markdown formatting. This journey adds the final polish: human-readable titles, timestamps, copy buttons, markdown, and auto-scrolling options.

**Why this priority**: These are the finishing touches that transform a merely functional application into a premier, professional-grade tool.

**Independent Test**: Test by creating a session with no explicit title and observing the UI correctly deriving and displaying one, and testing markdown formatting and interactive buttons on historical messages.

**Acceptance Scenarios**:

1. **Given** a session lacking a defined label, **When** loaded, **Then** the UI successfully derives a human-readable title without rendering the raw backend ID.
2. **Given** a message containing common markdown formatting, **When** rendered, **Then** lists, bold text, links, and inline code are formatted cleanly rather than as raw text.
3. **Given** a user has manually scrolled up to read past history in an active session, **When** a new message streams in, **Then** an auto-scroll button is visibly available to return to the bottom.

### Edge Cases

- What happens when a user navigates away from the session during an active stream? (The connection should terminate automatically, avoiding memory leaks).
- How does the system handle an attachment drag-and-drop attempt that exceeds the maximum size limit? (If a file exceeds 20MB, reject immediately on the frontend with a toast error notification).
- What happens if the real-time streaming connection fails to establish entirely?

### Out of Scope Explicitly

The following features have been explicitly deferred to future iterations and are NOT part of this overhaul:
- Multi-gateway profile switching
- SQLite persistence layer
- Voice input / Speech-to-Text (STT) integration
- Message branching / tree-based regeneration

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST establish a real-time data connection to stream active chat outputs for immediate visual rendering.
- **FR-002**: System MUST transparently fall back to periodic interval checks if the real-time connection drops or is unavailable.
- **FR-003**: System MUST offer a unified composer allowing changes to model overrides, thinking levels (Default, Low, Medium, High), and file attachments (up to 5 displayed chips) during an active ongoing session.
- **FR-004**: System MUST successfully strip internal orchestration tags (e.g., `[[routing_tag]]`) from text before displaying to the user.
- **FR-005**: System MUST cleanly render all standard payload forms (thought blocks, tools, text) and ensure unrecognized objects degrade to a safe fallback component instead of crashing.
- **FR-006**: System MUST parse and render standard Markdown elements (bold, italic, links, lists, simple tables) inside transcript bubbles.
- **FR-007**: System MUST consolidate metadata processes to guarantee a human-readable title is derived and displayed in both the sidebar and main header.
- **FR-008**: System MUST provide user interaction features on completed messages, including copy-to-clipboard functionality.
- **FR-009**: System MUST support keyboard shortcuts in the composer: Enter to send, Shift+Enter for newline, Cmd+Enter to force send, and Escape to blur.
- **FR-010**: System MUST provide a mechanism to manually collapse or hide the right context/orchestration panel to maximize transcript flow width on smaller screens.
- **FR-011**: System MUST provide a clear empty state for the Active Context panel when no background operations are occurring, consisting of a premium illustration or icon and helper text explaining the panel's purpose.

### Key Entities 

- **ChatEvent**: Represents a distinct update from the backend (can be a partial text snippet or a final message state).
- **Session**: The top-level conversational container with metadata attributes (title, default model, default thinking level).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of standard long-running agent prompts begin rendering incrementally on the screen in under 500ms, with zero occurrences of 5+ second blank waiting states.
- **SC-002**: Zero occurrences of unhandled payload error boundaries in the user interface during standard agent operations.
- **SC-003**: 100% feature functional parity between the fresh session creation composer and the active session continuation composer.
- **SC-004**: Zero visible routing tags (`[[...]]`) left remaining in transcript feeds.
