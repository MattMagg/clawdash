# Claw Dash Post-Audit Review: Orchestration UI Failures

## Overview
This document analyzes the current state of the Agent Orchestration UI (`003-agent-orchestration-ui`) against the requested features from the post-audit improvements specification (`docs/plans/2026-02-21-claw-dash-post-audit-improvements.md`). 

Based on the provided screenshot and user feedback, several key features are either incomplete, rendering incorrectly, or missing entirely.

---

## 1. Left Sidebar (Sessions List)
**Observed Problem:** The session list displays duplicated, unhelpful raw metadata ("Conversation info (untrusted metadata): webchat") instead of human-readable session titles or chat previews.
**Specification Alignment (P0 Phase C & D):** The list was supposed to include "preview text and timestamps" and have "Session auto-names from first message". The current implementation fails to parse or display derived titles, rendering the navigation pane visually broken and functionally useless for finding past chats.

## 2. Top Header (Active Session Info)
**Observed Problem:** The header displays the raw session key ID string (`agent:main:1771793471876`) completely unformatted.
**Specification Alignment (P0 Phase C):** The session header was explicitly designed to show a "Title (editable), agent name + emoji, model badge, session key, token usage summary". Exposing the raw database key as the primary title is a severe regression from the intended premium aesthetic.

## 3. Transcript Feed (Unhandled Payloads & Artifact Bleed)
**Observed Problem 1:** A glaring red error block reading `UNRECOGNIZED PAYLOAD` dominates the screen. It is exposing a raw JSON object `{ "type": "thinking", "thinking": "The user sent a test message..." }`.
**Observed Problem 2:** The actual response text begins with raw structural routing tags: `[[reply_to_current]] Hey Matt...`.

**Specification Alignment (P0 Phase B):** 
The transcript was designed to handle "Tool use blocks" and "Thinking blocks: Expandable 'thinking' sections when the model uses extended thinking." The new `normalize-content.ts` parser and the `<DeepThoughtBlock>` are completely failing to catch and render the `"thinking"` event type, falling back to a raw error boundary. Additionally, backend system tags like `[[reply_to_current]]` are bleeding into the user-facing text stream instead of being stripped or handled invisibly.

## 4. Bottom Controls (Message Composer)
**Observed Problem:** The active session input field still houses the old, disconnected toggles for `Basic` and `Deep Think` buttons. 
**Specification Alignment (P0 Phase A):** The composer from the pre-session page was updated to use accurate string-level reasoning configs (`low, medium, high`) and integrated attachment support. This active chat composer is a legacy component that has not been synced with the "Rich Message Composer" requirements (missing inline model selection, missing attachments, outdated reasoning toggles).

## 5. The "Streaming Thing" (Missing Real-Time Updates)
**Observed Problem:** The user noted that "The agent doesnt show any streaming." The UI is likely waiting for the final, completed `event: "chat" (state: "final")` payload and then aggressively polling to grab the entire history chunk at once.
**Specification Alignment (P0 Phase B & E):** The post-audit document explicitly required a "Streaming indicator: Animated typing/thinking indicator when the agent is processing" and an "Optimistic message rendering" pass via "Live transcript: New messages appear without manual refresh". The failure to implement streaming provides terrible UX, especially when handling long reasoning traces or sub-agent delegations that require live feedback.
