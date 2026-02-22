# Spec 003: Agent Orchestration UI — A Comprehensive UX Tear-down & Implementation Guide

## 1. Executive Summary: The Shift from "Chat" to "Orchestration"

Current LLM interfaces (like ChatGPT or basic Claude web UI) use a linear conversational paradigm: User prompts -> AI streams back text. 

However, autonomous agents (e.g., Devin, SWE-agent, Claude Code) operate fundamentally differently. They "think" in massive loops, trigger dozens of tool calls (running commands, reading files, searching the web), and often deploy sub-agents. Force-fitting this asynchronous, multi-modal process into a standard text chat results in a UX nightmare of raw JSON dumps, unreadable terminal logs, and overwhelming "thought" tokens.

To elevate Claw Dash from a standard chat wrapper to a premium command center, we must transform the `SessionWorkspace` into an **Agent Orchestration Environment**.

---

## 2. Research: Dissecting State-of-the-Art Agent UIs

### A. Devin AI (Cognition Labs)
**The Paradigm:** The Sandbox Timeline
- **UX Approach:** Devin does not pretend to be a chatbot; it acts as a teammate operating in a sandbox.
- **Key Features:**
  - **The Timeline:** The left pane tracks Devin’s actions over time. Instead of just text, it renders actionable blocks: "Devin parsed the spec", "Devin ran a bash script".
  - **Context Panels:** The right pane is dynamic. If Devin is browsing, it shows a headless browser. If coding, it shows a code editor/diff viewer. If running a script, it shows a full terminal.
  - **Human Interruptions:** Users can "take the keyboard" at any time, inserting themselves into the execution loop.

### B. Claude Code (Anthropic) & SWE-agent
**The Paradigm:** Terminal-First Multi-Agent Operations
- **UX Approach:** Built by engineers for engineers. Claude Code executes strictly in the terminal but introduces structure to the chaos.
- **Key Features:**
  - **Sub-Agent Delegation:** It visually groups execution blocks when a "Routing" agent spins up a "Coding" agent.
  - **Collapsible Thoughts:** It doesn't print 5,000 tokens of raw internal planning to `stdout` by default; it summarizes intent while hiding the heavy chain-of-thought processing.

### C. GitHub Copilot Workspace
**The Paradigm:** Plan -> Execute -> Diff
- **UX Approach:** Highly deterministic workflow aimed at specific tasks.
- **Key Features:**
  - Provides a mutable "Task List" before execution begins.
  - Heavy reliance on interactive File Diffs to show the user exactly what changed, requiring explicit approval before a merge.

---

## 3. Applying These Paradigms to Claw Dash

Given Claw Dash's existing architecture (React, Next.js, standard Websocket gateway), we will adopt a hybrid of Devin's "Timeline" and Claude Code's "Sub-Agent visibility", tailored to the `SessionWorkspace`.

### Component 1: The Orchestration Timeline (Refactoring `transcript.tsx`)

Currently, `transcript.tsx` maps over an array of `messages` and bubbles them. We will refactor this to an **Intelligent Event Router**.

When the gateway streams messages, they often contain internal data beyond pure text (e.g., Anthropic's block schema containing `tool_use`). The frontend must intercept these and render specialized orchestration components:

1. **`<DeepThoughtBlock>`**: Deep-thinking models output massive `<think>` or reasoning blocks. We will parse these out of the raw text and wrap them in a collapsed, animated accordion. This keeps the timeline clean while allowing power users to inspect the agent's logic.
2. **`<ToolExecutionCard>`**: When the agent uses a tool (e.g., `execute_bash` or `read_file`), we render a sleek, compact card. 
   - *State 1 (Loading)*: An animated spinner and text: *"Executing script deploy.sh..."*
   - *State 2 (Success)*: Turns green/slate. Clicking it expands a `<TerminalStream>` or JSON block showing the exact tool result.
3. **`<SubAgentDelegationBlock>`**: (Inspired by Claude Code). If OpenClaw's event stream indicates a multi-agent handoff, we render a nested container. It visually brackets all subsequent actions until the sub-agent returns control, displaying the sub-agent's unique avatar and role.
4. **`<HitlApprovalCard>`**: When the agent attempts a destructive action requiring Human-in-the-Loop clearance, the stream pauses and renders a high-contrast card with Approve/Reject buttons, firing a mutation back to the OpenClaw `/approve` endpoint.

### Component 2: The Active Context Pane (Right Sidebar)

Currently, the right pane of `SessionWorkspace` statically shows the Agent Config. This is wasted real estate during active orchestrations.

We will upgrade this to the **Active Context Pane** (similar to Devin's right-hand sandbox).
- When the agent is primarily conversing, it shows the standard Config.
- When the agent triggers a file edit tool, it seamlessly swaps to a `<CodeDiffViewer>` rendering the changes.
- When the agent triggers a Long-Running Process (LRP) bash command, it swaps to a live `<TerminalContext>` block.

---

## 4. Required Technical Implementations

To execute this vision cleanly without creating massive technical debt, we must follow a strict layered approach:

### A. Data Layer (The Parser)
We must implement a normalizer in `src/lib/normalize-content.ts` that can reliably sniff out tool uses and thought blocks from the raw `unknown` payload sent by the `history` TRPC endpoint.
```typescript
type ParsedEvent = 
  | { type: 'text', content: string }
  | { type: 'thought', content: string }
  | { type: 'tool_call', name: string, input: any, status: 'pending' | 'success' | 'error', result?: any }
  | { type: 'delegation', agentName: string, events: ParsedEvent[] }
  | { type: 'approval_req', action: string, pending: boolean };
```

### B. UI Layer (The Orchestration Components)
Create `src/components/sessions/orchestration/` to house the specialized React components. They must strictly adhere to the new premium aesthetic established in Phase 2 (glassmorphism, subtle glows, `tw-animate-css` staggering).

### C. Integration Layer (`transcript.tsx`)
Refactor the transcript map function. Instead of returning standard message bubbles, it passes the `ParsedEvent` to an `EventFactory` which returns the appropriate specialized component.

## 5. Conclusion
This architecture respects the asynchronous, messy reality of agentic workflows. By containing tools in expandable cards, shifting terminal output to context panes, and visualizing multi-agent delegations, Claw Dash will provide an unparalleled window into autonomous OpenClaw operations.
