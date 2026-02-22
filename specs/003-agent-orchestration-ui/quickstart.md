# Custom Agent Orchestration UI Components Guide

Welcome to Phase 3 of the Claw Dash Session UI. The generic chat interface has been upgraded to an Event-Routed Orchestration Timeline.

## Core Concepts

1. **The Timeline is immutable.** The `transcript.tsx` component iterates over `ParsedEvent` objects rather than raw strings.
2. **Components are isolated.** Every block (like `<DeepThoughtBlock>` or `<ToolExecutionCard>`) manages its own expanded/collapsed display state.
3. **No global state.** Do not use React Context or Zustand to manage which visual component is active. State and ordering are purely derived from the chronological list of parsed events returned by the TRPC gateway.

## Component Library

All orchestration pieces live in `src/components/sessions/orchestration/`.

### 1. `DeepThoughtBlock.tsx`
Wraps thousands of tokens of `<think>` reasoning into an elegant, closed accordion. Click to view the chain-of-thought.

### 2. `ToolExecutionCard.tsx`
Replaces raw JSON outputs of bash commands or file edits. Shows status (Loading -> Success/Fail). Features an expand toggle to view raw input/output payloads if needed.

### 3. `SubAgentDelegationBlock.tsx`
Handles multi-agent architectures visually by nesting all activities of a spawned sub-agent inside a bordered container. Indicates the sub-agent's role and avatar.

### 4. `HitlApprovalCard.tsx`
Displays during human-in-the-loop pauses. Provides large Accept and Deny buttons that send resolution mutations to the `/approve` OpenClaw protocol endpoints.
