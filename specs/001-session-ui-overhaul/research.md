# Research & Technical Decisions: Session UI Overhaul

## 1. Real-Time Streaming Architecture

**Decision**: Implement a Server-Sent Events (SSE) bridge `/api/sessions/[key]/stream` that subscribes to the existing server-side `ChatStreamBroker`, which itself listens to the OpenClaw gateway WebSocket `event:chat` events.

**Rationale**: The foundation requires instant streaming of `state: "delta"` chunks from the existing `chat` gateway events. The Next.js server already maintains the WebSocket connection to the gateway. An SSE endpoint is a lightweight, standard mechanism to push these events from the Next.js server to the React client without introducing new protocols or altering the trpc HTTP batch link. The client will supplement this stream with the existing 5-second trpc polling for eventual consistency.

**Alternatives considered**:
- *tRPC WebSocket Subscriptions (v11)*: Rejected due to the complexity of dual transports (mixing HTTP batch for queries and WS for subs).
- *Direct Client-to-Gateway WS Connection*: Rejected. The gateway currently assumes a single authenticated operator client (the server abstraction). Creating multiple client sockets violates the architecture's "single process" constraint.

## 2. Composer State Management & Parity

**Decision**: Rebuild `controls-bar.tsx` into a new `composer.tsx` component that manages its own local state (model override, thinking level, and attachments array) but relies on `useSessionStreamContext()` for dispatching the actual mutation and handling the active streaming/abort capability.

**Rationale**: Mid-session control adjustments must not unexpectedly patch the entire session's default settings via `sessions.patch`. The new approach passes `model` and `thinkingLevel` as send-time parameters mapped precisely to the pre-session form's payload structure. Drag-and-drop attachments will be processed into base64 strings client-side (with a 20MB limit) before formatting the request payload.

**Alternatives considered**:
- *Global Zustand Store for Composer*: Rejected. The composer's input state is ephemeral. A React `useState` bounded inside the component is sufficient.

## 3. Unhandled Payload Graceful Fallback

**Decision**: Augment the `parseEvents()` utility in `normalize-content.ts` to identify the known payload types (including the Claude extended `thinking` blocks that lack `<think>` syntax). Any object completely evading the schema will fall through to an `UnknownPayloadCard` component rather than a red error boundary.

**Rationale**: Fulfills Constitution Principle III (Attention-First UI). Unrecognized data should not look like a fatal system crash during observation-mode operations. It will be rendered as a muted, collapsible JSON tree.

**Alternatives considered**:
- *Silently dropping unknown payloads*: Rejected. This violates observability. The operator must know what the gateway is emitting, even if it's unexpected.
