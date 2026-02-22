# OpenClaw Fresh Install Design

**Date:** 2026-02-22
**Version:** OpenClaw 2026.2.21
**Status:** Draft — pending approval

## Goal

Clean install of OpenClaw 2026.2.21 on macOS (Apple Silicon, Node v24.13.0). Single-user, local-only, automation-heavy setup with multiple agents that orchestrate each other.

## What's in 2026.2.21

This version shipped Feb 21, 2026. Key items relevant to this install:

- **Security hardening** — 100+ fixes including RCE, command injection, SSRF in browser navigation, symlink/TOCTOU attacks, regex injection, path traversal. Baseline security headers (`X-Content-Type-Options`, `Referrer-Policy`) now set on gateway HTTP responses. New `browser.ssrfPolicy` config key for SSRF validation.
- **Prompt caching** — New `cacheRetention` parameter replaces legacy `cacheControlTtl`. Values: `none`, `short` (5min, default for API key auth), `long` (1hr, beta flag). Prompt segmentation improvements for better cache utilization.
- **Thread-bound subagent sessions** — Sub-agents can bind to Discord threads for persistent routing. Config: `session.threadBindings`, `channels.discord.threadBindings.spawnSubagentSessions`. Not needed for this install (no Discord) but available.
- **Gemini 3.1 Pro** — New model provider option.
- **Gateway stability** — Startup handling fixes, message backup improvements, browser command flow reliability.
- **Model chooser** — Reduced excessive tool-use weighting. Sonnet 4 as default baseline.
- **Memory** — MMR re-ranking and temporal decay for hybrid search (shipped in 2026.2.17, included in .21).

## Install Method

**Official installer + onboarding wizard** (recommended by [Getting Started](https://docs.openclaw.ai/start/getting-started)):

```bash
curl -fsSL https://get.openclaw.ai | bash
openclaw onboard --install-daemon
```

The installer auto-detects architecture, handles Node detection, and installs the CLI globally. The onboarding wizard creates `~/.openclaw/`, generates a gateway token, configures auth, and installs the launchd LaunchAgent.

**Fallback** (if installer has issues with existing Node v24):
```bash
npm install -g openclaw@latest
openclaw onboard --install-daemon
```

## Configuration

Based on [Configuration Reference](https://docs.openclaw.ai/gateway/configuration-reference), [Exec Tool](https://docs.openclaw.ai/tools/exec), [Security](https://docs.openclaw.ai/gateway/security), [Sub-Agents](https://docs.openclaw.ai/tools/subagents), [Session Pruning](https://docs.openclaw.ai/concepts/session-pruning), [Compaction](https://docs.openclaw.ai/concepts/compaction), [Memory](https://docs.openclaw.ai/concepts/memory), and [Anthropic Provider](https://docs.openclaw.ai/providers/anthropic).

### Gateway

```json5
{
  "gateway": {
    "mode": "local",
    "bind": "loopback",       // 127.0.0.1 only — no LAN/internet exposure
    "port": 18789             // default; Claw Dash expects this
  }
}
```

Per security docs: loopback binding keeps Control UI inaccessible from the network. Port 18789 is the documented default. v2026.2.21 now sets security headers on gateway HTTP responses automatically.

**Device auth bypass** (required for Node.js Control UI clients like Claw Dash):

```json5
{
  "gateway": {
    "controlUi": {
      "allowInsecureAuth": true,
      "dangerouslyDisableDeviceAuth": true
    }
  }
}
```

v2026.2.21 requires WebCrypto device identity for Control UI connections. Node.js WebSocket clients (Claw Dash, probes) cannot provide device identity — they lack browser WebCrypto context. `dangerouslyDisableDeviceAuth` disables this check. Safe on loopback with token auth. `allowInsecureAuth` alone has known bugs ([#1679](https://github.com/openclaw/openclaw/issues/1679), [#2248](https://github.com/openclaw/openclaw/issues/2248)) — both flags are needed.

### Exec

```json5
{
  "tools": {
    "exec": {
      "host": "gateway",        // run commands on host with login PATH merged
      "security": "full",       // no exec restrictions
      "ask": "off",             // no approval prompts
      "pathPrepend": ["/opt/homebrew/bin", "/usr/local/bin"]
    }
  }
}
```

| Setting | Value | Default | Why this value |
|---------|-------|---------|----------------|
| `host` | `"gateway"` | `"sandbox"` | Agents need access to local binaries (git, node, etc.). Sandbox runs in Docker and won't find them. Per docs: exec on `host=gateway` merges login-shell PATH into the exec environment. |
| `security` | `"full"` | `"allowlist"` (for gateway host) | Single operator, all agents trusted. Maintaining an allowlist creates friction for automation. Per-agent `tools.deny` lists provide scoping instead. |
| `ask` | `"off"` | `"on-miss"` | Headless cron jobs hang waiting for approval when ask is enabled. Per exec docs: leaving ask enabled on a headless system causes exec requests to hang. |
| `pathPrepend` | Homebrew + system paths | unset | Ensures `/opt/homebrew/bin` binaries are available to agents on Apple Silicon. |

### Elevated

```json5
{
  "tools": {
    "elevated": {
      "enabled": true
    }
  },
  "agents": {
    "defaults": {
      "elevatedDefault": "off"   // workaround for documented bug
    }
  }
}
```

Per [Elevated Mode Docs](https://docs.openclaw.ai/tools/elevated): there is a documented bug where `elevatedDefault` can default to `"on"` in some versions. Explicitly setting `"off"` prevents agents from unexpectedly requiring elevated approval.

### Agent-to-Agent Communication

Two mechanisms exist (both shipped, both needed):

**`sessions_spawn`** — Parent spawns child agent tasks. Non-blocking. Child announces results back to parent. Configured per-agent via `subagents.allowAgents`.

**`sessions_send`** — Direct synchronous messaging between agents (ping-pong). Enables sibling communication without parent relay. Configured globally via `tools.agentToAgent`.

Note: The [Agent Teams RFC](https://github.com/openclaw/openclaw/discussions/10036) (`gateway.teams`) proposes richer coordination (shared task lists, direct teammate messaging) but is **Draft status targeting OpenClaw 2.x** — not shipped. Do not include `gateway.teams` in config.

```json5
{
  "tools": {
    "agentToAgent": {
      "enabled": true,
      "allow": ["main", "openclaw-ops"]
    }
  }
}
```

### Prompt Caching (Anthropic)

v2026.2.21 uses the new `cacheRetention` parameter (replaces legacy `cacheControlTtl`). Anthropic charges 1.25x for cache writes but 0.1x for reads — significant savings for long sessions and automation.

```json5
{
  "agents": {
    "defaults": {
      "models": {
        "anthropic/claude-opus-4-6": {
          "alias": "opus",
          "params": {
            "cacheRetention": "long"   // 1hr cache (vs 5min default)
          }
        }
      }
    }
  }
}
```

| Value | Duration | Notes |
|-------|----------|-------|
| `"none"` | No caching | Disable prompt caching |
| `"short"` | 5 minutes | Default for API key auth |
| `"long"` | 1 hour | Extended cache; requires beta flag |

To keep cache warm, pair with a heartbeat interval just under the TTL:

```json5
{
  "agents": {
    "defaults": {
      "heartbeat": {
        "every": "55m",           // just under 1hr to keep cache warm
        "activeHours": {
          "start": "07:00",
          "end": "23:00"
        }
      }
    }
  }
}
```

### Compaction

Compaction summarizes older conversation history when sessions approach the context window limit. The summary persists in the session JSONL.

```json5
{
  "agents": {
    "defaults": {
      "compaction": {
        "mode": "safeguard",             // chunked summarization (safer than "default")
        "reserveTokensFloor": 24000,     // minimum tokens reserved for response
        "memoryFlush": {
          "enabled": true,               // silent agentic turn before compaction
          "softThresholdTokens": 6000,   // trigger flush this many tokens before compaction
          "systemPrompt": "Session nearing compaction. Store durable memories now.",
          "prompt": "Write any lasting notes to memory/YYYY-MM-DD.md; reply with NO_REPLY if nothing to store."
        }
      }
    }
  }
}
```

| Setting | Why |
|---------|-----|
| `mode: "safeguard"` | Chunked summarization is more reliable than `"default"` for long histories. Prevents context loss. |
| `memoryFlush.enabled` | Before compaction, the agent gets a silent turn to write durable facts to memory files. Prevents "woke up with amnesia" after compaction. |
| `softThresholdTokens: 6000` | Gives the agent enough room to write memories before context is actually compacted. |

### Context Pruning

Prunes old tool results from in-memory context before each LLM call. Does NOT modify on-disk session history. Only active for Anthropic API calls.

```json5
{
  "agents": {
    "defaults": {
      "contextPruning": {
        "mode": "cache-ttl",             // prune when Anthropic cache expires
        "ttl": "1h",                     // match cacheRetention TTL
        "keepLastAssistants": 3,         // preserve recent continuity
        "softTrimRatio": 0.3,
        "hardClearRatio": 0.5,
        "minPrunableToolChars": 50000,
        "softTrim": {
          "maxChars": 4000,
          "headChars": 1500,
          "tailChars": 1500
        },
        "hardClear": {
          "enabled": true,
          "placeholder": "[Old tool result content cleared]"
        }
      }
    }
  }
}
```

| Setting | Why |
|---------|-----|
| `mode: "cache-ttl"` | Only prunes when Anthropic cache has expired, so you don't pay to re-process recently cached context. |
| `ttl: "1h"` | Matches the `cacheRetention: "long"` setting for optimal cost savings. |
| `keepLastAssistants: 3` | Always keeps the 3 most recent assistant messages intact for continuity. |
| `softTrim` | First pass: compress large tool outputs to head+tail snippets (preserves structure). |
| `hardClear` | Second pass: replace very old content entirely with a placeholder. |

**Known issue**: [#10986](https://github.com/openclaw/openclaw/issues/10986) — `cache-ttl` pruning can skip on first request after gateway restart. Workaround: rely on `compaction.mode: "safeguard"` as the safety net.

### Memory Search

OpenClaw stores memories as Markdown files in the workspace. The search system supports hybrid retrieval (vector + keyword), MMR diversity, and temporal decay.

```json5
{
  "agents": {
    "defaults": {
      "memorySearch": {
        "enabled": true,
        "sources": ["memory", "sessions"],
        "experimental": {
          "sessionMemory": true          // index session transcripts for search
        },
        "query": {
          "hybrid": {
            "enabled": true,
            "vectorWeight": 0.7,         // 70% semantic similarity
            "textWeight": 0.3,           // 30% keyword matching
            "candidateMultiplier": 4,    // 4x candidate pool before re-ranking
            "mmr": {
              "enabled": true,           // Maximal Marginal Relevance
              "lambda": 0.7             // 0 = max diversity, 1 = max relevance
            },
            "temporalDecay": {
              "enabled": true,           // boost newer memories
              "halfLifeDays": 30         // score halves every 30 days
            }
          }
        },
        "cache": {
          "enabled": true,
          "maxEntries": 50000            // SQLite embedding cache
        }
      }
    }
  }
}
```

| Setting | Why |
|---------|-----|
| `hybrid.enabled` | Combines semantic search with keyword matching — better recall for exact terms, names, error strings, code symbols. |
| `mmr.enabled` | Reduces redundant/near-duplicate results. Without it, top results often repeat the same information from slightly different files. |
| `mmr.lambda: 0.7` | Balanced: mostly relevance, with enough diversity to surface different topics. |
| `temporalDecay.enabled` | Long-running agents accumulate hundreds of daily notes. Decay prevents stale content from outranking recent, relevant context. |
| `halfLifeDays: 30` | Score halves monthly — recent memories rank higher but old facts still surface if relevant enough. |
| `cache.enabled` | Caches embeddings in SQLite so reindexing and frequent updates don't re-embed unchanged text. Significant speedup for large workspaces. |
| `sessionMemory: true` | Indexes session transcripts for search, so the agent can recall decisions and conversations from previous sessions. |

MMR and temporal decay can be enabled independently. Both are recommended for agents with large, long-running daily note histories.

### Session Management

```json5
{
  "session": {
    "scope": "per-sender",
    "reset": {
      "mode": "daily", "atHour": 4
    },
    "resetTriggers": ["/new", "/reset"],
    "maintenance": {
      "mode": "warn",           // warn | enforce
      "pruneAfter": "30d",      // clean up sessions older than 30 days
      "maxEntries": 500,        // max sessions per agent
      "rotateBytes": "10mb"     // rotate transcript files at 10MB
    }
  }
}
```

| Setting | Why |
|---------|-----|
| `maintenance.mode: "warn"` | Logs warnings about oversized sessions without auto-deleting. Switch to `"enforce"` after validating behavior. |
| `pruneAfter: "30d"` | Prevents unbounded session accumulation. 30 days retains enough history for context without disk bloat. |
| `maxEntries: 500` | Safety cap per agent. |
| `rotateBytes: "10mb"` | Rotates large transcript JSONL files to prevent single-file bloat. |

### Subagent Defaults

```json5
{
  "agents": {
    "defaults": {
      "subagents": {
        "maxConcurrent": 8,              // parallel subagent runs
        "archiveAfterMinutes": 60        // archive completed subagent sessions
      },
      "maxConcurrent": 4                 // concurrent sessions per agent
    }
  }
}
```

### Context Window

```json5
{
  "agents": {
    "defaults": {
      "contextTokens": 180000           // explicit context window budget
    }
  }
}
```

Setting this explicitly prevents OpenClaw from using the full model context window, which can lead to expensive and slow requests. 180K is a good balance for Opus 4.6 (200K window) — leaves headroom for response tokens.

### File Permissions

Per [security docs](https://docs.openclaw.ai/gateway/security):

```bash
chmod 700 ~/.openclaw
chmod 600 ~/.openclaw/openclaw.json
chmod 600 ~/.openclaw/.env
chmod 700 ~/.openclaw/credentials   # if present
```

### Workspace Bootstrap Files

On first run, OpenClaw creates these user-editable files in the workspace (`~/.openclaw/workspace/`):

| File | Purpose |
|------|---------|
| `AGENTS.md` | Operating instructions — startup behavior, memory strategy, rules |
| `SOUL.md` | Persona, tone, boundaries |
| `TOOLS.md` | User-maintained tool notes and conventions |
| `IDENTITY.md` | Agent name, vibe, emoji |
| `USER.md` | User profile and preferences |
| `HEARTBEAT.md` | Proactive task checklist (executed on heartbeat interval) |
| `BOOTSTRAP.md` | One-time first-run ritual (deleted after completion) |

These are injected into the system prompt on the first turn of each session. Blank files are skipped. Large files are truncated. Configure `bootstrapMaxChars` to control truncation threshold.

To add custom files to the system prompt injection:

```json5
{
  "agents": {
    "defaults": {
      "bootstrapFiles": ["memory/LESSONS.md"]   // additional files to inject
    }
  }
}
```

### Known Gotchas

Per Tavily research of official docs and GitHub issues:

| Gotcha | Mitigation |
|--------|------------|
| `$schema` root key rejected in some versions ([#14998](https://github.com/openclaw/openclaw/issues/14998)) | Omit `$schema` from openclaw.json. Validate with `openclaw doctor`. |
| `elevatedDefault` bug defaults to `"on"` | Explicitly set `agents.defaults.elevatedDefault: "off"` |
| `ask` enabled on headless system hangs exec | Set `tools.exec.ask: "off"` for automation |
| `cache-ttl` pruning skips on first load after restart ([#10986](https://github.com/openclaw/openclaw/issues/10986)) | Rely on `compaction.mode: "safeguard"` as safety net |
| `sessions_spawn` fails with pairing error in Docker ([#12210](https://github.com/openclaw/openclaw/issues/12210)) | Use `host=gateway` mode (not sandbox) for subagent spawning on local installs |
| Sharp/libvips build errors on macOS | Set `SHARP_IGNORE_GLOBAL_LIBVIPS=1` before install if needed |
| Gateway stuck "Starting..." | Check `lsof -nP -iTCP:18789 -sTCP:LISTEN` for port conflicts |
| `openclaw` command not found after npm install | Add `$(npm prefix -g)/bin` to PATH |

## Consolidated openclaw.json

All configuration sections above merged into a single reference. Apply on top of the wizard-generated config:

```json5
{
  // Gateway
  "gateway": {
    "mode": "local",
    "bind": "loopback",
    "port": 18789
  },

  // Tools
  "tools": {
    "exec": {
      "host": "gateway",
      "security": "full",
      "ask": "off",
      "pathPrepend": ["/opt/homebrew/bin", "/usr/local/bin"]
    },
    "elevated": {
      "enabled": true
    },
    "agentToAgent": {
      "enabled": true,
      "allow": ["main", "openclaw-ops"]
    }
  },

  // Session
  "session": {
    "scope": "per-sender",
    "reset": {
      "mode": "daily", "atHour": 4
    },
    "resetTriggers": ["/new", "/reset"],
    "maintenance": {
      "mode": "warn",
      "pruneAfter": "30d",
      "maxEntries": 500,
      "rotateBytes": "10mb"
    }
  },

  // Agent Defaults
  "agents": {
    "defaults": {
      "elevatedDefault": "off",
      "contextTokens": 180000,

      "model": {
        "primary": "anthropic/claude-opus-4-6"
      },
      "models": {
        "anthropic/claude-opus-4-6": {
          "alias": "opus",
          "params": { "cacheRetention": "long" }
        }
      },

      "heartbeat": {
        "every": "55m",
        "activeHours": { "start": "07:00", "end": "23:00" }
      },

      "compaction": {
        "mode": "safeguard",
        "reserveTokensFloor": 24000,
        "memoryFlush": {
          "enabled": true,
          "softThresholdTokens": 6000,
          "systemPrompt": "Session nearing compaction. Store durable memories now.",
          "prompt": "Write any lasting notes to memory/YYYY-MM-DD.md; reply with NO_REPLY if nothing to store."
        }
      },

      "contextPruning": {
        "mode": "cache-ttl",
        "ttl": "1h",
        "keepLastAssistants": 3,
        "softTrimRatio": 0.3,
        "hardClearRatio": 0.5,
        "minPrunableToolChars": 50000,
        "softTrim": { "maxChars": 4000, "headChars": 1500, "tailChars": 1500 },
        "hardClear": { "enabled": true, "placeholder": "[Old tool result content cleared]" }
      },

      "memorySearch": {
        "enabled": true,
        "sources": ["memory", "sessions"],
        "experimental": { "sessionMemory": true },
        "query": {
          "hybrid": {
            "enabled": true,
            "vectorWeight": 0.7,
            "textWeight": 0.3,
            "candidateMultiplier": 4,
            "mmr": { "enabled": true, "lambda": 0.7 },
            "temporalDecay": { "enabled": true, "halfLifeDays": 30 }
          }
        },
        "cache": { "enabled": true, "maxEntries": 50000 }
      },

      "subagents": {
        "maxConcurrent": 8,
        "archiveAfterMinutes": 60
      },

      "maxConcurrent": 4
    }
  }
}
```

## Install Steps

### Step 1: Install

```bash
curl -fsSL https://get.openclaw.ai | bash
```

### Step 2: Onboard with daemon

```bash
openclaw onboard --install-daemon
```

Walk through the wizard. This configures auth, gateway settings, and creates the launchd service.

### Step 3: Verify install

```bash
openclaw --version       # expected: openclaw/2026.2.21
openclaw gateway status
openclaw doctor --non-interactive
```

### Step 4: Configure openclaw.json

After the wizard generates the initial config, apply the consolidated configuration above. Validate after every edit:

```bash
openclaw doctor
```

### Step 5: Set file permissions

```bash
chmod 700 ~/.openclaw
chmod 600 ~/.openclaw/openclaw.json
chmod 600 ~/.openclaw/.env
```

### Step 6: Run security audit

```bash
openclaw security audit
```

Expected: warnings about `exec.security: "full"` — accepted for this setup.

### Step 7: Customize workspace files

Edit the bootstrap files created by the wizard:

```bash
ls ~/.openclaw/workspace/
# AGENTS.md  SOUL.md  TOOLS.md  IDENTITY.md  USER.md  HEARTBEAT.md
```

At minimum, configure `AGENTS.md` (operating instructions) and `SOUL.md` (persona).

### Step 8: Verify Claw Dash connectivity

```bash
cd ~/claw-dash && npm run dev
# Expected: [claw-dash] Gateway connected — v2026.2.21, N methods, N events
```

Claw Dash reads the gateway token from `~/.openclaw/.env` (`GATEWAY_AUTH_TOKEN`) automatically.

### Step 9: Shell completions (optional)

```bash
mkdir -p ~/.openclaw/completions
openclaw completions zsh > ~/.openclaw/completions/openclaw.zsh
# Only add to zshrc after verifying the file exists:
[ -f ~/.openclaw/completions/openclaw.zsh ] && {
  echo '' >> ~/.zshrc
  echo '# OpenClaw Completion' >> ~/.zshrc
  echo '[ -f "$HOME/.openclaw/completions/openclaw.zsh" ] && source "$HOME/.openclaw/completions/openclaw.zsh"' >> ~/.zshrc
}
```

## Verification Checklist

- [ ] `openclaw --version` returns `2026.2.21`
- [ ] `openclaw doctor --non-interactive` passes
- [ ] `openclaw gateway status` shows running
- [ ] `openclaw security audit` — no critical findings
- [ ] Claw Dash connects and shows gateway data
- [ ] Agent responds to a test message via Control UI (`openclaw dashboard`)
- [ ] Memory search returns results after a few conversations
- [ ] Heartbeat fires within expected interval

## Deferred (handle separately when ready)

- **Channels** — Slack, BlueBubbles, iMessage setup
- **Additional agents** — beyond the initial config
- **Cron jobs** — set up fresh after core is validated
- **Skills** — 26 eligible skills detected during onboarding. Evaluate and install as needed. Run `openclaw skills list` to see available skills, `openclaw skills install <name>` to add.
- **Hooks** — Event-driven shell scripts that fire on gateway lifecycle events. Notable hooks from onboarding:
  - `boot-md` — runs a Markdown file on agent boot
  - `bootstrap-extra-files` — injects additional files into agent context at startup
  - `session-memory` — auto-persists session context to memory files
  - `command-logger` — logs all commands for audit/debugging
  - Configure via `openclaw hooks` CLI or `hooks` section in openclaw.json. Research hook API and available community hooks before enabling.
- **Plugins** — Mem0, channel plugins, etc.
- **Model fallbacks** — configure `model.fallbacks` array after validating primary
- **Thread bindings** — Discord thread-bound subagent sessions (requires Discord channel)
- **Nodes (optional apps)** — macOS app (system integration + notifications), iOS app (camera/canvas), Android app (camera/canvas). Install via `openclaw dashboard` or docs.
- **Web search** — Requires Brave Search API key. Configure with `openclaw configure --section web` or set `BRAVE_API_KEY` env var. Docs: https://docs.openclaw.ai/tools/web
- **Hatching (TUI onboarding)** — Skipped during install. Run `openclaw dashboard --no-open` when ready to do the initial agent personality setup via TUI.

## Sources

- [Getting Started](https://docs.openclaw.ai/start/getting-started)
- [Install](https://docs.openclaw.ai/install)
- [Configuration Reference](https://docs.openclaw.ai/gateway/configuration-reference)
- [Exec Tool](https://docs.openclaw.ai/tools/exec)
- [Elevated Mode](https://docs.openclaw.ai/tools/elevated)
- [Security](https://docs.openclaw.ai/gateway/security)
- [Sub-Agents](https://docs.openclaw.ai/tools/subagents)
- [Session Tools](https://docs.openclaw.ai/concepts/session-tool)
- [Session Pruning](https://docs.openclaw.ai/concepts/session-pruning)
- [Compaction](https://docs.openclaw.ai/concepts/compaction)
- [Memory](https://docs.openclaw.ai/concepts/memory)
- [Session Management](https://docs.openclaw.ai/concepts/session)
- [Agent Runtime](https://docs.openclaw.ai/concepts/agent)
- [Anthropic Provider](https://docs.openclaw.ai/providers/anthropic)
- [Agent Teams RFC #10036](https://github.com/openclaw/openclaw/discussions/10036) (Draft — not shipped)
- [Troubleshooting](https://docs.openclaw.ai/gateway/troubleshooting)
- Tavily research (Feb 2026) — v2026.2.21 release notes, config best practices, community examples, known issues
