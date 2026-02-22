# Claw Dash Session UI Overhaul — Documentation Suite

> **Status:** Ready for implementation
> **Date:** 2026-02-22
> **Scope:** Complete redesign of `/sessions` and `/sessions/[key]` routes

---

## Document Map

| # | Document | Purpose |
|---|----------|---------|
| 01 | [Audit Findings](./01-AUDIT-FINDINGS.md) | Current-state analysis: confirmed bugs, UX gaps, and architectural debt |
| 02 | [Benchmark Analysis](./02-BENCHMARK-ANALYSIS.md) | Patterns extracted from Open WebUI, AnythingLLM, and Agent Chat UI |
| 03 | [Architecture — Streaming](./03-ARCHITECTURE-STREAMING.md) | Event-driven streaming pipeline: gateway → server → client → DOM |
| 04 | [Architecture — State Management](./04-ARCHITECTURE-STATE.md) | React Query + gateway event subscription + optimistic rendering |
| 05 | [Component Spec — Composer](./05-COMPONENT-COMPOSER.md) | Rich input with model selector, thinking level, attachments, keyboard shortcuts |
| 06 | [Component Spec — Message Feed](./06-COMPONENT-MESSAGE-FEED.md) | Transcript rendering: message bubbles, thinking blocks, tool cards, delegation blocks |
| 07 | [Component Spec — Session Chrome](./07-COMPONENT-SESSION-CHROME.md) | Header, sidebar, metadata display, session lifecycle |
| 08 | [Styling & Design Language](./08-STYLING-DESIGN-LANGUAGE.md) | Color tokens, typography, motion, spatial rules |
| 09 | [Implementation Sequence](./09-IMPLEMENTATION-SEQUENCE.md) | Phased task breakdown with file-level diffs and dependencies |

---

## Guiding Principles

1. **Streaming-first.** Every message renders incrementally. The user never stares at a blank screen.
2. **Event-driven invalidation.** Replace polling-only with gateway event subscriptions for instant updates.
3. **Operator-grade density.** This is a command center, not a consumer chatbot. Information density > whitespace.
4. **Zero unhandled payloads.** Every gateway event type renders a polished component. No red error boundaries in normal operation.
5. **Parity with pre-session form.** Model selection, thinking levels, attachments, and skills must be available mid-conversation, not only at session creation.

## Non-Goals (Out of Scope)

- Multi-gateway profile switching (P3 roadmap item)
- SQLite persistence layer (P3 roadmap item)
- Voice input / STT integration
- Message branching / regeneration (defer to future iteration)
