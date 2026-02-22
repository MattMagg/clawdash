# Agent Orchestration UI Domain Models

This document defines the core frontend data structures required to parse and reliably render the new orchestration timeline. These structures map over the base gateway `Message` interface to create semantic UI blocks.

## 1. Context Extension: `Message` to `ParsedEvent`
The standard `Message` from the tRPC history lacks specific UI tagging. We derive the `ParsedEvent` type inside `transcript.tsx` to handle the routing logic safely.

```typescript
export type ParsedEventType = 
  | "text" 
  | "thought" 
  | "tool_call" 
  | "tool_result" 
  | "delegation" 
  | "approval" 
  | "unknown";

export interface ParsedEvent {
  id: string; // Unique identifier (e.g., tool_call_id or msg_id)
  type: ParsedEventType;
  
  // Display constraints
  isPending?: boolean;
  timestampMs?: number;

  // Type-specific Payload
  payload: unknown; 
}
```

## 2. Specialized Payloads

The `payload` block above is strictly typed based on `type`.

### `thought`
```typescript
interface ThoughtPayload {
  rawText: string;
  tokenCountEstimate?: number;
}
```

### `tool_call`
```typescript
interface ToolCallPayload {
  toolName: string;
  arguments: Record<string, unknown>; // Inputs
  result?: string | Record<string, unknown>; // Output after completion
  error?: string; // If execution crashed
}
```

### `delegation`
```typescript
interface DelegationPayload {
  agentId: string;
  roleDescription: string;
  status: "spinning_up" | "active" | "completed";
  handoffSummary?: string;
  nestedEvents?: ParsedEvent[]; // Recursive block
}
```

### `approval`
```typescript
interface ApprovalPayload {
  actionDescription: string;
  resolution?: "approved" | "rejected";
}
```

## 3. The Event Router Architecture
The layout strategy relies on a stateless mapper function, acting as the Single Source of Truth for timeline rendering.

```mermaid
graph TD
    A[Raw tRPC History] -->|normalizeContent| B(ParsedEvent Array)
    B --> C{EventRouter.tsx}
    C -->|type='text'| D[Standard Bubble]
    C -->|type='thought'| E[<DeepThoughtBlock>]
    C -->|type='tool_call'| F[<ToolExecutionCard>]
    C -->|type='delegation'| G[<SubAgentDelegationBlock>]
    C -->|type='approval'| H[<HitlApprovalCard>]
```
