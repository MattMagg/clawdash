# Tasks: Session UI Overhaul

**Input**: Design documents from `/specs/001-session-ui-overhaul/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Phase 1: Setup & Data Access (Shared Infrastructure)

**Purpose**: Establish the backend streaming infrastructure necessary for all subsequent UI features.

- [ ] T001 Implement `ChatStreamBroker` singleton in `src/lib/chat-stream-broker.ts`
- [ ] T002 Wire `ChatStreamBroker` publish method to gateway events in `src/server/server.ts`
- [ ] T003 Implement Server-Sent Events (SSE) route in `src/app/api/sessions/[key]/stream/route.ts`

---

## Phase 2: Foundational UI Hooks (Blocking Prerequisites)

**Purpose**: Core React hooks and utilities that MUST be complete before ANY user story UI can be attached.

- [ ] T004 Implement `useSessionStream` hook and reducer in `src/hooks/use-session-stream.ts`
- [ ] T005 [P] Update `parseEvents()` in `src/lib/normalize-content.ts` to identify and strip `[[routing_tags]]`
- [ ] T006 [P] Update `parseEvents()` to gracefully handle unknown payloads (preventing React error boundaries)

**Checkpoint**: Foundation ready - the frontend can now subscribe to live gateway events and parse them safely.

---

## Phase 3: User Story 1 - Real-time Streaming (Priority: P1) 🎯 MVP

**Goal**: Transform the active message rendering from polling-based to character-by-character real-time streaming.

**Independent Test**: Send a prompt that generates a long response and observe the real-time character-by-character update without waiting for the final output.

### Implementation for User Story 1

- [ ] T007 [US1] Wrap `src/app/sessions/[key]/page.tsx` payload rendering in `useSessionStream` hook context
- [ ] T008 [US1] Create or modify `StreamingMessage` component inside `src/components/sessions/transcript.tsx` to handle streaming text blocks
- [ ] T009 [US1] Ensure trpc polling re-fetches cleanly upon receiving a `final` SSE state
- [ ] T010 [US1] Implement automatic UI fallback to polling if the SSE connection drops

**Checkpoint**: At this point, User Story 1 should be fully functional. Messages stream live on the screen without red error boundaries.

---

## Phase 4: User Story 2 - Unified Composer Experience (Priority: P2)

**Goal**: Port pre-session configuration (models, thinking, attachments) to the active session composer.

**Independent Test**: Override the model and thinking level mid-conversation, attach a file, and verify the platform processes the message with those specific parameters.

### Implementation for User Story 2

- [ ] T011 [US2] Create unified composer component in `src/components/sessions/composer.tsx`
- [ ] T012 [P] [US2] Implement Model Selector dropdown inside composer
- [ ] T013 [P] [US2] Implement Thinking Level segmented control inside composer
- [ ] T014 [US2] Implement drag-and-drop attachment logic with 20MB client-side rejection toast
- [ ] T015 [US2] Wire composer submission to send active states as parameters (replacing old `sessions.patch` pattern)
- [ ] T016 [US2] Implement "Stop" / abort capability mapping to the Active Stream state

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently.

---

## Phase 5: User Story 3 & 4 - Polish, Chrome, & Metadata (Priority: P3)

**Goal**: Eradicate raw UX patterns (backend keys instead of titles) and implement premium interactive features.

**Independent Test**: Create a session with no explicit title and observe the UI correctly deriving and displaying one. Test markdown formatting and copy buttons on historical messages.

### Implementation for User Story 3 & 4

- [ ] T017 [P] [US3] Implement `UnknownPayloadCard` fallback component for rendering unhandled data shapes
- [ ] T018 [P] [US3] Ensure Extended Claude `thinking` blocks are parsed and rendered correctly
- [ ] T019 [US4] Fix session routing logic to derive and display human-readable titles in Sidebar and Header
- [ ] T020 [US4] Implement react-markdown rendering within `transcript.tsx` message bubbles
- [ ] T021 [US4] Add interactive timestamps, auto-scroll resume buttons, and copy-to-clipboard actions to transcript
- [ ] T022 [US4] Implement empty state illustration + helper text in the Active Context right panel
- [ ] T023 [US4] Add mechanism to manually collapse/hide the right Context panel

**Checkpoint**: All user stories should now be independently functional and highly polished.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately. Modifies the underlying Next.js server connection.
- **Foundational (Phase 2)**: Depends on Phase 1 completion - blocks the UI implementation stories.
- **User Stories (Phase 3+)**: Must be executed sequentially (Platform infrastructure limits parallel UI changes on the same route components without conflict).

### Parallel Opportunities

- Normalization functions (`parseEvents()`) in the Foundational phase can be executed in parallel.
- Distinct isolated UI components (Model Selector, Thinking Level toggle, UnknownPayloadCard) can be built in parallel.

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL)
3. Complete Phase 3: User Story 1 (Real-time Streaming)
4. **STOP and VALIDATE**: Verify the core value proposition (streaming) functions locally before proceeding to composer and polish capabilities.
