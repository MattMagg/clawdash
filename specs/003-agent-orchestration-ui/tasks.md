# Tasks: Agent Orchestration UI

**Input**: Design documents from `/specs/003-agent-orchestration-ui/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, quickstart.md

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [ ] T001 Create `src/components/sessions/orchestration/` directory structure

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T002 Define `ParsedEvent` domain models in `src/lib/normalize-content.ts`
- [ ] T003 Implement AST/regex parsing logic to map TRPC payloads to `ParsedEvent[]` in `src/lib/normalize-content.ts`
- [ ] T004 Refactor main renderer to map over `ParsedEvent[]` instead of raw strings in `src/components/sessions/transcript.tsx`
- [ ] T005 Implement error boundary fallback (Raw Event card) for unrecognized payloads in `src/components/sessions/transcript.tsx`

**Checkpoint**: Foundation ready - the transcript gracefully renders normal text and handles raw unrecognized JSON payloads safely.

---

## Phase 3: User Story 1 - Inspecting Multi-Agent Workflows (Priority: P1) 🎯 MVP

**Goal**: Provide visual confirmation when a primary agent delegates work to a specialized sub-agent, mapping the nesting perfectly.

**Independent Test**: Can be fully tested by triggering an agent that natively spawns a sub-agent and verifying that the UI creates a distinct, nested visual block for the sub-agent's activities.

### Implementation for User Story 1

- [ ] T006 [P] [US1] Create `<SubAgentDelegationBlock>` in `src/components/sessions/orchestration/sub-agent-delegation-block.tsx`
- [ ] T007 [US1] Integrate `<SubAgentDelegationBlock>` into the `EventRenderer` router in `src/components/sessions/transcript.tsx`

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently. Delegations create nested bounding boxes.

---

## Phase 4: User Story 2 - Comprehending Agent Thought Processes (Priority: P1)

**Goal**: Wrap dense internal agent reasoning into a clean, collapsible accordion.

**Independent Test**: Can be fully tested by sending a prompt that generates a `<think>` block and verifying it is rendered as a clean, collapsible UI element.

### Implementation for User Story 2

- [ ] T008 [P] [US2] Create `<DeepThoughtBlock>` accordion component in `src/components/sessions/orchestration/deep-thought-block.tsx`
- [ ] T009 [US2] Integrate `<DeepThoughtBlock>` into the `EventRenderer` router in `src/components/sessions/transcript.tsx`

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently. `<think>` XML blocks are hidden by default.

---

## Phase 5: User Story 3 - Monitoring Tool Execution (Priority: P2)

**Goal**: Display exact external tool calls (searches, bash commands) and their status in concise UI cards.

**Independent Test**: Can be fully tested by asking the agent to search the web or edit a file, and verifying a unique UI card represents the action.

### Implementation for User Story 3

- [ ] T010 [P] [US3] Create `<ToolExecutionCard>` component in `src/components/sessions/orchestration/tool-execution-card.tsx`
- [ ] T011 [US3] Integrate `<ToolExecutionCard>` into the `EventRenderer` router in `src/components/sessions/transcript.tsx`

**Checkpoint**: All user stories should now be independently functional.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories (Dynamic UI states, missing cards, and active artifact viewing)

- [ ] T012 Implement Active State logic to derive the currently active tool from the `ParsedEvent[]` array in `src/app/sessions/[key]/page.tsx`
- [ ] T013 Update `SessionWorkspace` right-panel layout to swap `ConfigPanel` for an active context viewer in `src/components/sessions/session-workspace.tsx`
- [ ] T014 [P] Create `<HitlApprovalCard>` for gateway execution blocks in `src/components/sessions/orchestration/hitl-approval-card.tsx`
- [ ] T015 Integrate `<HitlApprovalCard>` into the `EventRenderer` router in `src/components/sessions/transcript.tsx`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3-5)**: All depend on Foundational phase completion
  - User stories can then proceed in parallel if desired, since the base router exists.
- **Polish (Final Phase)**: Depends on all user stories being complete.

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2).
- **User Story 2 (P1)**: Can start after Foundational (Phase 2).
- **User Story 3 (P2)**: Can start after Foundational (Phase 2).

### Parallel Opportunities

- T006, T008, T010, T014 can all be completed in parallel since they involve scaffolding isolated React components before they are integrated into the main `transcript.tsx` event router.
