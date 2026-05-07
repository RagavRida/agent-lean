# agent-lean

**Cut input + output tokens across Claude Code, Cursor, Windsurf, and Codex.**

Every turn, AI coding tools ship tool schemas — the JSON descriptions of every tool (Read, Edit, MCP tools, etc.) — to the model. With a handful of MCP servers enabled, this can be **20–40K tokens per turn, before you type anything**. Across 20 turns that's 400–800K tokens paid just to describe tools you may not use.

`agent-lean` auto-detects which AI tools you have installed and manages MCP profiles, skill installation, and token measurement across all of them uniformly.

## Supported tools

| Tool         | Config path                         | MCP profiles | Memory measure | Skill install |
|--------------|-------------------------------------|:---:|:---:|:---:|
| Claude Code  | `~/.claude.json`                    | ✅  | ✅  | ✅  |
| Cursor       | `~/.cursor/mcp.json`                | ✅  | ✅  | ✅  |
| Windsurf     | `~/.codeium/windsurf/mcp_config.json` | ✅  | ✅  | ✅  |
| Codex        | `~/.codex/config.toml`              | ✅  | ✅  | ✅  |

Roadmap: Cline, GitHub Copilot, Aider, Antigravity.

`agent-lean` gives you **eight concrete levers**:

1. **MCP profiles** — swap which MCP servers are active by task. The big input-side win.
2. **Smart auto-profiling** — analyze your prompt and auto-recommend the leanest profile. _New in v0.4._
3. **Schema minification** — strip verbose descriptions/examples from tool schemas (~40-60% savings). _New in v0.4._
4. **Tool deduplication** — detect MCP servers that overlap with built-in capabilities. _New in v0.4._
5. **Session budget tracking** — track cumulative per-session token spend on schemas. _New in v0.4._
6. **Scoped agents** — tool-limited subagents so tool-heavy work stays out of your main context.
7. **MCP measurement** — real per-turn tool-schema cost (`--exact` spawns MCPs and measures real bytes).
8. **Output-side skills** — one-command install of curated MIT-licensed skills like [caveman](https://github.com/JuliusBrussee/caveman) (~65% fewer output tokens).

> Pairs naturally with [`codebase-memory`](https://github.com/RagavRida/codebase-memory): one **writes** your per-turn context (rules files so the AI skips re-scanning); the other **measures** what that context is costing you.

## Install

Two ways to use it:

### As a Claude Code plugin (recommended)

```bash
# From inside Claude Code:
/plugin install RagavRida/agent-lean
```

Gives you slash commands inside the session:
- `/agent-lean:measure` — combined MCP + memory token measurement
- `/agent-lean:profile` — list/switch MCP profiles
- `/agent-lean:install` — install curated output-savings skills
- `/agent-lean:optimize` — full advisory flow (measure → recommend → apply with consent)

Plus the scoped agents (`explorer`, `editor`, `researcher`, `git-worker`) ship with the plugin.

### As a standalone CLI

```bash
npm install -g agent-lean
# or run without install:
npx agent-lean measure
```

## Quick start

```bash
# 1. See how much MCP schemas cost across ALL detected tools
agent-lean measure

# 2. See how much your CLAUDE.md + user memory cost
agent-lean measure --memory

# 3. Smart optimize: describe your task, get the leanest profile
agent-lean optimize "fix the CSS gradient on the hero"
#   → recommends: minimal (0 tokens/turn)

agent-lean optimize "create a PR for the auth refactor"
#   → recommends: git-only (~12K tokens/turn, saves ~$7/session)

# 4. Apply the recommendation automatically
agent-lean optimize "fix the button styles" --apply

# 5. Track token spend across a session
agent-lean budget start --model opus
agent-lean budget tick <session-id>
agent-lean budget report <session-id>

# 6. Analyze schema minification potential
agent-lean minify

# 7. Manual profile management
agent-lean profile list
agent-lean profile use minimal
agent-lean profile use git-only --tool cursor

# 8. Add output-side savings
agent-lean install caveman
```

## Smart Auto-Profiling _(New in v0.4)_

The biggest source of token waste is loading MCPs you don't need. The `optimize` command analyzes your prompt and recommends the leanest profile:

```bash
$ agent-lean optimize "refactor the button component styles"

agent-lean — Smart Profile Optimizer
════════════════════════════════════════════════════════════
  Prompt: "refactor the button component styles"

  🎯 Task type:  PURE CODE (no MCP servers needed)

  📋 Recommended profile: minimal
     MCP cost: ~0 tokens/turn
     Reason: Pure code task detected — no MCP servers needed.
```

```bash
$ agent-lean optimize "create a PR and search for best practices"

  🎯 Detected MCP needs:
     github             ███░░░░░░░ 33%
     brave-search       █████░░░░░ 50%

  📋 Recommended profile: git-only
     MCP cost: ~12,000 tokens/turn
     Savings vs full: ~24,500 tokens/turn (-67%)
     Over 20 turns (Opus): ~$7.35 saved
```

Add `--apply` to auto-switch to the recommended profile.

## Tool Deduplication _(New in v0.4)_

Some MCP servers duplicate capabilities already built into your AI tool. The `optimize` command warns you:

```
  ⚠️  Duplicate tool warnings:
     Claude Code: filesystem overlaps with: Read file contents, Write/edit files, Search files
       → ~4,000 tok/turn potentially wasted
```

## Session Budget Tracking _(New in v0.4)_

Track how much you're spending on tool schemas across a session:

```bash
agent-lean budget start --model opus
# → Started session: session-1715100000000

agent-lean budget tick session-1715100000000
# → Turn 1: +36,000 schema tokens (cumulative: 36,000)

agent-lean budget report session-1715100000000 --cache 90
# → Shows cost breakdown with cache consideration
```

## What each profile includes

| Profile     | MCP servers                         | Est. MCP tokens |
|-------------|-------------------------------------|-----------------:|
| `minimal`   | none                                | 0               |
| `git-only`  | github                              | ~12K            |
| `research`  | fetch, brave-search                 | ~6K             |
| `full`      | github, fetch, filesystem, slack, linear | ~36K       |

## Scoped agents

The `agents/` directory contains drop-in Claude Code agent definitions. Copy them into your project's `.claude/agents/` directory (or your user-level `~/.claude/agents/`) to use them.

| Agent        | Tools scoped to          | Use for                           |
|--------------|--------------------------|-----------------------------------|
| `explorer`   | Read, Grep, Glob         | Read-only codebase exploration    |
| `editor`     | Read, Edit, Write, Grep  | Targeted edits (no exploration)   |
| `researcher` | WebFetch, WebSearch, Read| External docs / research          |
| `git-worker` | Bash, Read               | Git-only workflows                |

**Why this helps:** when Claude invokes an agent, only that agent's tool schemas load into its own context. Tool-heavy work doesn't bloat your main conversation.

## How token estimates work

Two modes:

**Default (`agent-lean measure`)** — parses your `~/.claude.json`, counts MCP servers, and looks up empirical schema sizes in [`lib/mcp-sizes.js`](./lib/mcp-sizes.js). Unknown MCPs default to 8K tokens. Fast (no subprocess spawn), approximate.

**Exact (`agent-lean measure --exact`)** — spawns each configured MCP server, completes the MCP handshake, calls `tools/list`, and measures real schema JSON bytes. Token count uses ~3.5 chars/token heuristic (not Anthropic's tokenizer). Slower (10–30s), accurate for your actual server versions.

## Output-side savings via curated skills

Input tokens are only half the bill — Claude's **output** tokens are 5× more expensive (Opus: $75/M vs $15/M). `agent-lean install` fetches vetted third-party skills that compress output:

```bash
agent-lean install --list
agent-lean install caveman
```

Currently curated:

| Skill              | Source                          | Effect                               |
|--------------------|---------------------------------|--------------------------------------|
| `caveman`          | JuliusBrussee/caveman (MIT)     | Terse caveman-style output (~65% fewer output tokens) |
| `caveman-compress` | JuliusBrussee/caveman (MIT)     | Compression skill with benchmark scripts |

## Proof it works

Run the proof script yourself:

```bash
npm run proof
```

It spawns three real MCP servers (`everything`, `memory`, `sequential-thinking` — no auth required), completes the MCP handshake, and measures their actual `tools/list` byte sizes.

### End-to-end verification with mitmproxy

Want to see the savings on the wire? [`docs/verify-with-mitmproxy.md`](./docs/verify-with-mitmproxy.md) walks you through capturing actual Claude Code → `api.anthropic.com` requests, inspecting the `tools` array, and confirming that swapping profiles changes what you're billed for.

## Honest caveats

- **Core Claude Code tools (Read, Edit, Bash, etc.) always load.** You can't remove them via settings. `agent-lean` reduces MCP tokens, not core tool tokens.
- **Prompt caching reduces the cost in practice.** If your session stays active under 5 minutes between turns, schemas are cached and re-billed at ~10% rate. The savings compound when sessions span longer or cache is missed.
- **Deferred tools (built into Claude Code) already help.** If you see tools listed by name only with a `ToolSearch` hint, they're already lazy-loaded — this tool complements that, doesn't replace it.

## Roadmap

- [x] ~~Hook-based auto-profile switcher~~ → `optimize` command (v0.4)
- [x] ~~Schema minification analysis~~ → `minify` command (v0.4)
- [x] ~~Tool deduplication detection~~ → integrated into `optimize` (v0.4)
- [x] ~~Session budget tracking~~ → `budget` command (v0.4)
- [ ] Proxy-based lazy tool loading (defer full schemas until first call)
- [ ] Per-project profile overrides
- [ ] Integration with `.claude/settings.json` permissions
- [ ] CI integration: fail builds if MCP token budget exceeded

## Contributing

PRs welcome. Particularly useful contributions:

- Refined MCP schema sizes in `lib/mcp-sizes.js`
- Additional profiles for common workflows
- Additional scoped agent templates
- More capability signals in `lib/auto-profile.js`

## License

MIT
