# Data Model: Session UI Overhaul

## Key Entities & Extracted Types

The overhaul primarily enhances existing read layers rather than creating new database tables (avoiding SQLite per restrictions). The focused data models represent the internal React state and the Event payloads traversing the SSE bridge.

### 1. `ChatEvent` (Gateway Event Payload)
The atomic unit of data pushed through the SSE stream.

**Fields**:
- `type`: `"chat"` (Constant)
- `sessionKey`: `string` (The identifier for the active session)
- `runId`: `string` (Groups deltas belonging to a single generation)
- `seq`: `number` (Sequence ordering)
- `state`: `"delta" | "final" | "error" | "aborted"`
- `message`: `unknown` (The actual content chunk; usually a string, or an object containing `text` or `thinking`)

### 2. `StreamState` (Client-Side Reducer State)
Managed by the `useSessionStream` hook.

**Fields**:
- `activeRunId`: `string | null`
- `streamingContent`: `string` (Accumulated delta text)
- `streamingEvents`: `ParsedEvent[]` (The normalized blocks for rendering)
- `isStreaming`: `boolean`
- `lastCompletedSeq`: `number` (Used to trigger history invalidation)

### 3. `ComposerPayload` (Submission Contract)
The shape of data produced by the new unified composer when hitting "Send".

**Fields**:
- `text`: `string` (The user's prompt)
- `model`: `string | undefined` (Override for generation)
- `thinkingLevel`: `"default" | "low" | "medium" | "high" | undefined`
- `attachments`: `Array<{ name: string, data: string, type: string }>` (Base64 encoded files, max 20MB)

## State Transitions (Stream Hook)
1. **Idle** → RECEIVE `delta` → State: `isStreaming: true`, accumulates text, sets `activeRunId`.
2. **Streaming** → RECEIVE `delta` → Appends to `streamingContent`.
3. **Streaming** → RECEIVE `final` → State: `isStreaming: false`, clears `streamingContent`, increments `lastCompletedSeq`.
4. **Streaming** → CALL `abortRun()` → Emits API call, UI transforms to `aborted` state (handled via event or manual stop).
