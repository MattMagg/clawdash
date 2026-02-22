# Quickstart: Session UI Overhaul

## Getting Started with Development

1. **Prerequisites**
   Ensure the local OpenClaw gateway is running. A local database setup is not needed for this feature as the session UI streams states directly from the gateway websocket.

2. **Connecting to the Gateway**
   Run the gateway diagnostic probe to confirm the connection is active and protocol version 3 is available:
   ```bash
   npm run probe
   ```

3. **Running the Application**
   Start the Next.js development server. It will concurrently establish the server-side WebSocket client to the OpenClaw gateway:
   ```bash
   npm run dev
   ```
   Navigate to `http://localhost:3939/sessions` and open or create a session.

4. **Testing the SSE Bridge**
   When the Next.js server is running, the new Server-Sent Events stream endpoint is available at `/api/sessions/[key]/stream`. You can verify this by injecting a prompt that generates a long response (e.g., "Write a large python script") and observing the character-by-character render.

## Key Development Files
- `src/lib/chat-stream-broker.ts`: The central server-side bridge. Modifying this requires a server restart.
- `src/app/api/sessions/[key]/stream/route.ts`: Evaluates the SSE stream.
- `src/hooks/use-session-stream.ts`: The client-side hook managing internal React state for UI components.
- `src/components/sessions/composer.tsx`: Controls the user input formatting.
- `src/lib/normalize-content.ts`: Contains the parsing logic for UI fallback states and event types.
