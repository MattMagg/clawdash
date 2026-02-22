# Role & Objective
You are an expert Frontend Architect, UX Researcher, and Next.js Engineer. Your objective is to create a comprehensive, world-class documentation suite for overhauling and perfecting the Claw Dash chat session UI. You must design an interface that serves as a premium, highly functional command center for agent orchestration.

# Context & Known Issues
The current chat session UI has severe UX regressions and missing features outlined in `ui-audit-report.md` and `docs/plans/2026-02-21-claw-dash-post-audit-improvements.md`. Key known issues include:
- **Missing Streaming:** The agent does not show real-time streaming; the UI waits for final payloads instead of optimistic, live rendering.
- **Broken Session Metadata:** The sidebar shows unparsed strings instead of human-readable conversation titles, and the active header displays raw database IDs.
- **Unhandled Payloads:** Expected events like `thinking` blocks render as glaring red JSON error boundaries instead of polished accordion components.
- **Tag Bleed:** Internal routing tags (e.g., `[[reply_to_current]]`) bleed into the user-facing message feed.
- **Outdated Composer:** The active chat input lacks the robust model selection, thinking level toggles, and attachment support recently added to the pre-session layout.

# Execution Workflow

## Phase 1: Live Application Audit & Walkthrough
1. Launch the local development server by running `npm run dev` inside the `claw-dash` directory.
2. Utilize your browser interaction capabilities (via the Claude Chrome extension or browser tools) to navigate to `http://localhost:3939/sessions`.
3. Conduct a full, interactive user journey. Start a new session, send messages, and observe the UI's behavior.
4. Verify the known issues listed above, establish a baseline context for the current UX, and identify any additional discrepancies, layout shifts, or areas lacking premium interaction design.

## Phase 2: Open Source Benchmark Research
To ensure the proposed design represents the absolute state-of-the-art in AI chat interfaces, comprehensively examine the frontend codebases, component architectures, and styling layouts of the following local reference repositories:
- `/Users/matthewmaggio/open-webui`
- `/Users/matthewmaggio/anything-llm`
- `/Users/matthewmaggio/agent-chat-ui`
Extract layout paradigms, streaming implementations, and styling best practices that can be adapted to Claw Dash's unique orchestration requirements.

## Phase 3: Investigation & Proposal Generation
Leverage your complete arsenal of tools, knowledge, and skills to propose optimal architectural fixes and UX improvements. You have access to:
- **Tools:** `context7`, `tavily`, `shadcn ui`
- **Skills/Plugins:** `frontend design`, `ralph loop`
*Note: Use your best judgment on when and how to deploy these resources based on your dynamic findings. Do not wait for explicit step-by-step tool instructions.*

## Phase 4: Comprehensive Documentation Output
Synthesize your live audit, benchmark research, and architectural investigation into a definitive documentation suite. 
- Formulate the documentation in any way you see fit. 
- You are required to dynamically create directories and multiple markdown files (e.g., splitting into component specs, state management for streaming, styling guidelines, etc.) if it best serves the comprehensiveness and readability of the plan.
- The final output must leave no ambiguity for the implementing engineer on how to transform the Claw Dash session workspace into a flawless, premium product.
