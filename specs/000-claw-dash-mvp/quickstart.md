# Quickstart: Claw Dash MVP

## Prerequisites

- Node.js 20+ and npm
- OpenClaw running locally with gateway enabled on port 18789
- Gateway auth token (in `~/.openclaw/.env` as `GATEWAY_AUTH_TOKEN`)

## Setup

```bash
# Clone and enter the project
cd /Users/matthewmaggio/claw-dash
git checkout 001-claw-dash-mvp

# Install dependencies
npm install

# Verify gateway connectivity (optional but recommended)
npm run probe
```

Expected probe output:
- `HANDSHAKE OK` with protocol 3
- List of 91+ available methods (dot notation)
- List of 19 available events
- Successful RPC calls to `agents.list`, `sessions.list`, `cron.list`

## Run

```bash
# Start the development server
npm run dev
```

Dashboard opens at **http://localhost:3939**

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `OPENCLAW_GATEWAY_URL` | `ws://127.0.0.1:18789` | Gateway WebSocket URL |
| `OPENCLAW_GATEWAY_TOKEN` | (from ~/.openclaw/.env) | Gateway auth token |
| `CLAW_DASH_PORT` | `3939` | Dashboard HTTP port |

Token resolution priority:
1. `OPENCLAW_GATEWAY_TOKEN` environment variable
2. `GATEWAY_AUTH_TOKEN` from `~/.openclaw/.env` (handles quoted values)

## Verify

1. **Connection indicator**: Top bar shows green dot + "Connected"
2. **System health**: Home page displays agent count, uptime, method/event counts
3. **Topology graph**: Agents appear as nodes with session badges
4. **Sessions**: Navigate to Sessions page, verify sessions load from all agents
5. **Cron**: Navigate to Cron page, verify all 22 jobs appear with status
6. **Gateway diagnostics**: Navigate to System page, verify connection details

## Troubleshooting

**Dashboard shows "Offline"**:
- Verify OpenClaw gateway is running: `openclaw status --deep`
- Check gateway port: `lsof -i :18789`
- Verify token: `npm run probe`

**Handshake fails**:
- Ensure `GATEWAY_AUTH_TOKEN` in `~/.openclaw/.env` is valid
- Check for quoted values in .env file (both single and double quotes handled)

**RPC errors**:
- Check System > Gateway Diagnostics for available methods
- Verify the method exists via `hasMethod()` check in diagnostics panel
- Some methods may require specific params (e.g., `chat.history` needs `sessionKey`)

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server (tsx + Next.js on port 3939) |
| `npm run build` | Production build |
| `npm run start` | Production server |
| `npm run probe` | Gateway connectivity probe |
