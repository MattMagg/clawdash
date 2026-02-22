# OpenClaw Fresh Install Design

**Date:** 2026-02-22
**Status:** Approved

## Context

OpenClaw was fully uninstalled. All system artifacts removed. Backup preserved at `~/openclaw-backup-2026-02-22/`.

Node.js v24.13.0 installed via nvm (exceeds v22 requirement).

## Decisions Made

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Install method | Wizard + daemon (`openclaw onboard --install-daemon`) | Creates ~/.openclaw, generates token, installs launchd |
| Deployment | Native (not Docker) | Single-user local, no overhead needed |
| Credentials | Restore .env from backup | 12 env vars carry over, no stale keys |
| Channels | None initially | Get gateway + agents stable first |
| Agents | Forge (main) + openclaw-ops only | Core agent + orchestrator; add others later |
| Plugins | Mem0 only | Memory persistence; channel plugins deferred |
| Workspace data | Restore identity files only (AGENTS.md, SOUL.md, etc.) | Fresh memory DBs, clean slate for session history |
| Cron | Skip entirely for now | All 21 jobs were failing (`model not allowed: openrouter/free`). Revisit after core is validated. |
| Exec policy | Full trust, no prompts | `security: "full"`, `ask: "off"`, `host: "gateway"` |
| Elevated | Enabled globally | Single operator, no untrusted inbound |
| Agent comms | `agentToAgent: true` + subagents config | Proven pattern from backup; orchestrator spawns child agents |
| Gateway | Loopback + token auth | Security perimeter = localhost + token |

## Design Details

### Exec Configuration

Based on Tavily research of official OpenClaw docs:

| Setting | Value | Why |
|---------|-------|-----|
| `tools.exec.host` | `"gateway"` | Commands run on host with login PATH. Default `"sandbox"` runs in Docker and misses local binaries. |
| `tools.exec.security` | `"full"` | No exec restrictions. Per-agent `tools.deny` handles scoping. |
| `tools.exec.ask` | `"off"` | Never prompt. `"on-miss"` or `"always"` would hang headless cron. |
| `tools.exec.notifyOnExit` | `true` | Observability for background exec sessions. |
| `tools.exec.pathPrepend` | `["/opt/homebrew/bin", "/usr/local/bin"]` | Homebrew + system binaries available to agents. |

### Gateway

| Setting | Value |
|---------|-------|
| `gateway.mode` | `"local"` |
| `gateway.bind` | `"loopback"` |
| `gateway.port` | `18789` |
| `gateway.auth.mode` | `"token"` (from `~/.openclaw/.env`) |
| `tools.agentToAgent.enabled` | `true` (same as backup) |
| `gateway.reload.mode` | `"hybrid"` |

### Agents (initial roster: 2 of 5)

| Agent | Role | Workspace | Tool Deny |
|-------|------|-----------|-----------|
| `main` (Forge) | Primary agent | `~/.openclaw/workspace` | `memory_forget`, `nodes`, `tts`, `gateway` |
| `openclaw-ops` (Forge-OPS) | Orchestrator | `~/.openclaw/workspace-openclaw-ops` | `browser`, `canvas`, `image`, `memory_forget`, `message`, `nodes`, `tts` |

Agents NOT configured initially (add later):
- `matt` (texting agent)
- `hidden-industries` (HI Ops)
- `marketopia` (Mktopia)

### New settings vs backup config

Added:
- `tools.exec.host: "gateway"`
- `tools.exec.security: "full"`
- `tools.exec.ask: "off"`
- `tools.exec.notifyOnExit: true`
- `tools.exec.pathPrepend: ["/opt/homebrew/bin", "/usr/local/bin"]`

Removed:
- `tools.exec.applyPatch.enabled: false` (let fresh default handle it)
- `gateway.controlUi.dangerouslyDisableDeviceAuth: true` (security downgrade, re-evaluate post-install)
- All channel configs (Slack, BlueBubbles, iMessage) — deferred
- 3 agents (matt, hidden-industries, marketopia) — deferred
- All 7 bindings — deferred (no channels, no inactive agents)
- Slack plugin, BlueBubbles plugin, qwen-portal-auth plugin — deferred

Preserved from backup:
- Auth profiles (anthropic, openai-codex, openrouter)
- Model defaults (opus primary, codex fallback)
- Models allowlist
- Agent defaults (contextTokens 180000, thinking high, maxConcurrent 4, subagents maxConcurrent 8)
- Memory search config (voyage provider, hybrid 75/25, cache 100k)
- Session config (per-channel-peer, prune 30 days)
- Hooks (boot-md, bootstrap-extra-files, command-logger, session-memory)
- Update channel: beta
- UI config (seamColor FF6B00, assistant name Forge)

## Install Steps

### Step 1: Install OpenClaw globally

```bash
npm install -g openclaw@latest
```

### Step 2: Run onboarding wizard

```bash
openclaw onboard --install-daemon
```

Creates `~/.openclaw/`, generates gateway token, installs launchd LaunchAgent.

### Step 3: Stop gateway before config changes

```bash
openclaw gateway stop
```

### Step 4: Restore credentials

```bash
cp ~/openclaw-backup-2026-02-22/config/.env ~/.openclaw/.env
```

12 env vars: GATEWAY_AUTH_TOKEN, SLACK_BOT_TOKEN, SLACK_APP_TOKEN, SLACK_SIGNING_SECRET, BLUEBUBBLES_PASSWORD, MEM0_API_KEY, VOYAGE_API_KEY, TAVILY_API_KEY, MATON_API_KEY, OPENROUTER_API_KEY, GEMINI_API_KEY, GOG_ACCOUNT.

### Step 5: Configure openclaw.json

Build the config with only the components being set up now. Use backup reference (`~/openclaw-backup-2026-02-22/config/openclaw.json.reference`) for values, but include only:

- Gateway block
- Tools block (new exec config + existing elevated/agentToAgent)
- Auth profiles + model configs
- Agent defaults (from backup)
- Agents list: only `main` and `openclaw-ops` (from backup)
- Mem0 plugin config (from backup)
- Memory search config (from backup)
- Session, hooks, UI, update, commands configs (from backup)
- No channels, no bindings, no channel plugins

### Step 6: Restore workspace identity files

```bash
# Forge workspace
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-main/AGENTS.md ~/.openclaw/workspace/
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-main/IDENTITY.md ~/.openclaw/workspace/
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-main/SOUL.md ~/.openclaw/workspace/
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-main/USER.md ~/.openclaw/workspace/
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-main/TOOLS.md ~/.openclaw/workspace/
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-main/HEARTBEAT.md ~/.openclaw/workspace/
cp -R ~/openclaw-backup-2026-02-22/workspaces/workspace-main/skills/ ~/.openclaw/workspace/skills/

# OpenClaw-Ops workspace
mkdir -p ~/.openclaw/workspace-openclaw-ops
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-openclaw-ops/AGENTS.md ~/.openclaw/workspace-openclaw-ops/
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-openclaw-ops/IDENTITY.md ~/.openclaw/workspace-openclaw-ops/
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-openclaw-ops/SOUL.md ~/.openclaw/workspace-openclaw-ops/
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-openclaw-ops/USER.md ~/.openclaw/workspace-openclaw-ops/
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-openclaw-ops/TOOLS.md ~/.openclaw/workspace-openclaw-ops/
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-openclaw-ops/HEARTBEAT.md ~/.openclaw/workspace-openclaw-ops/
cp ~/openclaw-backup-2026-02-22/workspaces/workspace-openclaw-ops/slack-channels.json ~/.openclaw/workspace-openclaw-ops/
cp -R ~/openclaw-backup-2026-02-22/workspaces/workspace-openclaw-ops/docs/ ~/.openclaw/workspace-openclaw-ops/docs/
```

### Step 7: Install Mem0 plugin

```bash
openclaw plugins install @mem0/openclaw-mem0@0.1.2
```

### Step 8: Restore supplementary config files

```bash
cp ~/openclaw-backup-2026-02-22/config/CLAUDE.md ~/.openclaw/CLAUDE.md
cp ~/openclaw-backup-2026-02-22/config/.mcp.json ~/.openclaw/.mcp.json
cp ~/openclaw-backup-2026-02-22/config/.gitignore ~/.openclaw/.gitignore
```

### Step 9: Set file permissions

```bash
chmod 700 ~/.openclaw
chmod 600 ~/.openclaw/openclaw.json
chmod 600 ~/.openclaw/.env
```

### Step 10: Start the gateway

```bash
openclaw gateway start
```

### Step 11: Validate

```bash
openclaw doctor --non-interactive
openclaw status --deep
openclaw security audit
```

Expected: security audit will warn about `exec.security: "full"` — this is accepted.

### Step 12: Verify Claw Dash connectivity

```bash
cd ~/claw-dash && npm run dev
# Expected: [claw-dash] Gateway connected — v<version>, N methods, N events
```

### Step 13: Shell completions (optional, after confirming file exists)

```bash
mkdir -p ~/.openclaw/completions
openclaw completions zsh > ~/.openclaw/completions/openclaw.zsh
# Only add to zshrc after verifying the file was created:
[ -f ~/.openclaw/completions/openclaw.zsh ] && {
  echo '' >> ~/.zshrc
  echo '# OpenClaw Completion' >> ~/.zshrc
  echo '[ -f "$HOME/.openclaw/completions/openclaw.zsh" ] && source "$HOME/.openclaw/completions/openclaw.zsh"' >> ~/.zshrc
}
```

Note: uses a guard (`[ -f ... ]`) so the zshrc error from before can't recur.

## Deferred Work

### Channels (add when ready)
- Slack (socket mode, slash command `/claw`, 11 channels with requireMention)
- BlueBubbles (iMessage relay at localhost:1234)
- Requires installing slack + bluebubbles plugins
- Restore bindings for channel→agent routing

### Agents (add when ready)
- `matt` — texting agent (workspace-matt)
- `hidden-industries` — HI Ops (external workspace at ~/hi-pro-ops-dash)
- `marketopia` — Mktopia (workspace-marketopia)

### Cron Jobs (add when ready)
All 21 jobs from backup are failing with `"model not allowed: openrouter/free"`. Every job had `"model": "openrouter/free"` hardcoded. Before restoring:

1. Decide on cron model strategy (remove override to use agent default, switch to haiku, or fix freeride/openrouter)
2. Disable jobs for agents not yet configured (hidden-industries: 6 jobs, marketopia: 2 jobs)
3. Review frequency of high-volume jobs (dashboard-refresh: every 30min, priority-alerts: every 20min)

Backup reference: `~/openclaw-backup-2026-02-22/cron/jobs.json`

Job inventory (21 total):
- openclaw-ops: 9 jobs (health checks, dashboards, watchdogs, audits)
- main/Forge: 5 jobs (Gmail workflows)
- hidden-industries: 6 jobs (HI Gmail + repo standup)
- marketopia: 2 jobs (ClickUp + SharePoint)

### Skills
- freeride (OpenRouter free models) — was enabled, needs proper setup before cron can use openrouter/free
- api-gateway (Maton) — was enabled
- spotify-player — was disabled

### Memory
- Memory SQLite DBs not restored (clean slate)
- Mem0 cloud memories persist server-side regardless
- Voyage embeddings will rebuild as new sessions run

## Verification Checklist

- [ ] `openclaw doctor` passes with no critical issues
- [ ] `openclaw status --deep` shows gateway running, 2 agents loaded (main, openclaw-ops)
- [ ] `openclaw security audit` — no critical findings (exec:full warning is expected/accepted)
- [ ] Claw Dash connects: `[claw-dash] Gateway connected`
- [ ] Forge agent responds to a test message
- [ ] openclaw-ops agent responds to a test message
- [ ] Agent-to-agent communication works (openclaw-ops can reach Forge)

## Sources

- [OpenClaw Exec Tool Docs](https://docs.openclaw.ai/tools/exec)
- [OpenClaw Security Docs](https://docs.openclaw.ai/gateway/security)
- [OpenClaw Configuration Docs](https://docs.openclaw.ai/gateway/configuration)
- [OpenClaw Configuration Examples](https://docs.openclaw.ai/gateway/configuration-examples)
- [OpenClaw Cron Jobs Docs](https://docs.openclaw.ai/automation/cron-jobs)
- [Agent Teams RFC](https://github.com/openclaw/openclaw/discussions/10036)
- Tavily deep research (Feb 2026) — exec, elevated, and orchestration config patterns
- `~/openclaw-backup-2026-02-22/config/openclaw.json.reference`
- `~/openclaw-backup-2026-02-22/RESTORE-GUIDE.md`
