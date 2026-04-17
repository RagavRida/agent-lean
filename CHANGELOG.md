# Changelog

## 0.3.0 — 2026-04-18

**Renamed: `claude-lean` → `agent-lean`.**

- Multi-tool support via an adapter layer: Claude Code, Cursor, Windsurf, Codex.
- `measure`, `profile use`, and `install` auto-detect installed tools and operate across all of them (or target one with `--tool <id>`).
- New `lib/adapters/` interface — each tool adapter exposes `getMcpServers`, `setMcpServers`, `rulesPaths`, `skillDestination`.
- Added `@iarna/toml` dependency for Codex config support.

## Unreleased

- `agent-lean measure --exact` — spawns configured MCP servers, completes the MCP handshake, measures real `tools/list` schema bytes. Falls back to static estimate on handshake failure.
- `agent-lean measure --memory` — measures `CLAUDE.md`, recursively expands `@imports`, and counts user-level memory token footprint. Auto-detects [codebase-memory](https://github.com/RagavRida/codebase-memory) setups.
- `agent-lean install <skill>` — installs curated MIT-licensed output-savings skills to `~/.claude/skills/`. Bundles [caveman](https://github.com/JuliusBrussee/caveman) and `caveman-compress` with attribution.
- **Plugin form** — `.claude-plugin/plugin.json` + `.claude-plugin/marketplace.json` + slash commands (`/agent-lean:measure`, `/agent-lean:profile`, `/agent-lean:install`, `/agent-lean:optimize`). Install via `/plugin install RagavRida/agent-lean` from inside Claude Code.
- `npm run proof` — reproducible proof script that measures 3 no-auth reference MCPs and writes `proof.json`.
- `docs/verify-with-mitmproxy.md` — guide to capture real Claude Code API requests and verify on-the-wire savings.
- Fix: force `en-US` locale for number formatting (avoids locale-specific outputs like `7,30,000`).
- Fix: dollar savings formatted to 2 decimals in `diff` output.

## 0.1.0 — 2026-04-17

Initial release.

- MCP profiles: `minimal`, `git-only`, `research`, `full`
- Scoped agents: `explorer`, `editor`, `researcher`, `git-worker`
- CLI: `measure`, `profile list/use/save`, `diff`
- Auto-backup of existing `~/.claude.json` on profile switch
