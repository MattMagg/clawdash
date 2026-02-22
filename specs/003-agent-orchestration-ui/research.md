# Phase 0 Research: Agent Orchestration UI

## Unknown 1: Markdown AST vs Regex parsing for "Thought" blocks
**Context**: We need to extract `<think>...</think>` tags from a raw string stream safely, ensuring we don't accidentally parse normal markdown code blocks that happen to contain the word "think".
**Decision**: Use basic Regex extraction prioritized *before* the markdown parser runs.
**Rationale**: Anthropic and DeepSeek inject `<think>` tags directly into the raw text stream. Running a full AST parser (like `remark`) just to find XML tags is overkill and risks dropping raw text. A non-greedy regex (`/<think>([\s\S]*?)<\/think>/g`) applied during the `normalizeContent` step is highly performant and isolates the reasoning tokens perfectly.
**Alternatives considered**: 
- `remark-parse` AST traversal (Too heavy, overcomplicates the simple text normalization pipeline).

## Unknown 2: Handling Unrecognized Tool Payloads
**Context**: If the OpenClaw gateway updates its tool schema (e.g., adding a new "deploy_server" tool) before the UI updates, how does the frontend render it?
**Decision**: Safely stringify the `unknown` payload into a generic `<RawEventCard>`.
**Rationale**: Dropping the event obscures system state from the operator. However, attempting to render a specialized card for an unknown tool will likely crash the React component tree. A generic JSON-dump card satisfies Principle V (Read-First MVP) by keeping the app stable while ensuring the data remains observable.

## Unknown 3: Managing dynamic Context Panel views
**Context**: The right pane needs to swap between the `ConfigPanel`, a `<CodeDiffViewer>`, and a `<TerminalStream>` based on whatever the agent is *currently* doing.
**Decision**: Calculate the "Active Artifact" derived state by finding the last unresolved/pending tool call in the `ParsedEvent[]` array.
**Rationale**: Storing global UI state (e.g., in a Zustand store) to track "what the right panel should show" is brittle. Since the `Transcript` already holds the chronological array of all events, finding the most recent `tool_call` event and passing its metadata to the right panel ensures the UI stays perfectly synchronized with the immutable chat history.
**Alternatives considered**: 
- React Context/Zustand global store (Creates parallel state vectors that can fall out of sync with the actual chat log).
