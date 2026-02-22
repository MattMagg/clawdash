# 02 — Benchmark Analysis

Three open-source AI chat interfaces were analyzed for patterns applicable to Claw Dash's orchestration UI.

---

## Open WebUI (SvelteKit)

**Repo:** `/Users/matthewmaggio/open-webui`
**Relevance:** Most mature consumer-facing AI chat. 2,800-line Chat.svelte — comprehensive feature set.

### Streaming
- SSE via `createOpenAITextStream()` using Web Streams API (`TextDecoderStream → EventSourceParserStream`)
- Async generator yields `TextStreamUpdate` objects: `{ value, sources, done }`
- Optional large-delta chunking: breaks >3-char chunks into randomized 1-3 char pieces for smoother visual streaming
- Content appended incrementally: `message.content += update.value`

### Thinking/Reasoning Blocks
- Stored as `<details>/<summary>` HTML tags inline in message content
- `preprocessForEditing()` extracts details before edit mode
- `removeAllDetails()` strips thinking from clipboard copies
- Native HTML collapse/expand — no custom component needed

### Message Input (1,930 lines)
- Rich text editor with command system: `@model`, `/command`, `#tag`, `$variable`
- Variable substitution: `{{CLIPBOARD}}`, `{{USER_NAME}}`, `{{CURRENT_DATE}}`
- File upload: drag-drop, click, paste — with HEIC conversion and image compression
- Voice recording with STT integration
- Per-message model switching via `@model-name` syntax

### Layout
- Tree-based message history with branching (parent/child IDs, `childrenIds[]`)
- `max-w-5xl mx-auto` content width, toggleable widescreen
- Auto-scroll with manual scroll detection and "jump to latest" button
- Group-hover action buttons (copy, edit, delete, regenerate)

### Key Takeaway for Claw Dash
The delta-chunking trick (splitting large responses into smaller visual chunks) produces a smoother streaming effect. The `<details>` approach for thinking blocks is simpler than custom accordion components but less styleable.

---

## Agent Chat UI (Next.js + LangGraph SDK)

**Repo:** `/Users/matthewmaggio/agent-chat-ui`
**Relevance:** Purpose-built for LLM agent orchestration. Closest analog to Claw Dash's domain.

### Streaming
- `useStream` hook from `@langchain/langgraph-sdk/react` — opinionated streaming state management
- Context-based: `StreamProvider` wraps app, `useStreamContext()` in child components
- Optimistic updates: `optimisticValues: (prev) => { ...prev, messages: [...prev.messages, newMessage] }`
- Stream modes: `streamMode: ["values"], streamSubgraphs: true, streamResumable: true`

### Message Parts Architecture
Messages use a `parts` array instead of flat `content` string:
```typescript
message.parts: Array<
  | { type: 'text'; text: string }
  | { type: 'tool-{toolName}'; args: unknown; result: unknown }
  | { type: 'reasoning'; thinking: string }
>
```
This preserves the order and type of model outputs (reasoning → tool calls → text).

### Tool Call Rendering
- Tool invocations: header with tool name + ID badge, table of arguments as key-value pairs
- Tool results: JSON/text rendering with animated collapse/expand (Framer Motion height animation)
- Truncation: 4 lines or 500 chars, expandable
- Synthetic tool messages for missing responses: `"Successfully handled tool call."`

### Interrupt / HITL Handling
- `AgentInbox` component for structured HITL interrupts (tabbed UI for multiple simultaneous interrupts)
- `GenericInterruptView` fallback: table with smart rendering (URLs clickable, complex values as JSON)
- Expandable: collapses by default, shows first 5 entries

### Scroll Management
- `use-stick-to-bottom` package — dedicated library for chat scroll behavior
- `StickToBottom` wrapper component on message list

### Key Takeaway for Claw Dash
The **parts array** pattern is the right model for Claw Dash's `ParsedEvent` system — it already works this way. The `useStream` context pattern is worth adapting: a `StreamProvider` that wraps the session workspace and provides real-time message state to all children. The animated tool result expansion is a small but high-impact UX win.

---

## AnythingLLM (React + Express)

**Repo:** `/Users/matthewmaggio/anything-llm/frontend`
**Relevance:** Workspace-based chat with agent WebSocket support.

### Streaming
- SSE via `@microsoft/fetch-event-source` (fetchEventSource library)
- `handleChat()` callback processes each chunk type:
  - `textResponseChunk` — streaming text
  - `finalizeResponseStream` — end marker with metrics
  - `statusResponse` — thought/status bubbles
  - `abort` / `stopGeneration` — cancellation
- Separate WebSocket for agent sessions: `ws://localhost/api/agent-invocation/{socketId}`

### State Management
- `window.dispatchEvent(new CustomEvent(...))` for cross-component communication
- `ABORT_STREAM_EVENT`, `CLEAR_ATTACHMENTS_EVENT` — event-bus pattern
- Draft messages persisted in `sessionStorage` for recovery

### Composer
- Textarea with auto-resize
- Undo/Redo via Ctrl+Z / Ctrl+Shift+Z
- Slash commands (`/`) and agent mentions (`@`)
- Attachment support with token counting and context window validation
- `localStorage` draft persistence

### Message Components
- `HistoricalMessage` — past messages with edit, regenerate, fork-thread actions
- `PromptReply` — actively streaming message with thought chain support and animation
- `StatusResponse` — thoughts/status shown as separate component type

### Key Takeaway for Claw Dash
The **dual transport** pattern (HTTP SSE for chat + WebSocket for agent events) maps well to Claw Dash's architecture where the gateway WebSocket already provides event streams. The `PromptReply` vs `HistoricalMessage` split — using different components for streaming vs completed messages — is a useful simplification.

---

## Cross-Benchmark Pattern Summary

| Pattern | Open WebUI | Agent Chat UI | AnythingLLM | **Recommendation for Claw Dash** |
|---------|-----------|---------------|-------------|----------------------------------|
| **Streaming transport** | SSE + Web Streams | LangGraph SDK useStream | fetchEventSource | Gateway WebSocket events → tRPC subscription or SSE endpoint |
| **Message structure** | Flat content string | Parts array | Flat content string | **Keep ParsedEvent[] — already a parts-like array** |
| **Thinking blocks** | `<details>` HTML | Custom Reasoning component | StatusResponse component | **Custom collapsible component** (already have DeepThoughtBlock) |
| **Tool calls** | N/A (consumer chat) | Table + animated expand | N/A | **Keep ToolExecutionCard, add animation** |
| **Scroll** | IntersectionObserver + manual detection | use-stick-to-bottom | Custom scroll handler | **use-stick-to-bottom** (smallest, most reliable) |
| **Composer** | Rich text + commands | Textarea + file upload | Textarea + slash commands | **Textarea + control bar** (not rich text — operator UI) |
| **Streaming message** | Same component, appending | Same component, parts update | Separate PromptReply component | **Separate StreamingMessage component** |
| **Optimistic rendering** | Immediate append | useOptimistic from SDK | Immediate state update | **Optimistic user message + ghost assistant skeleton** |
