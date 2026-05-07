# Changelog

## 0.4.0 — Smart Token Recovery

### New features

- **`agent-lean optimize "<prompt>"`** — Analyze your task and auto-recommend the leanest MCP profile. Detects task type (pure code, git, research, etc.) from prompt keywords and selects the profile with minimal waste. Add `--apply` to auto-switch.
- **`agent-lean minify`** — Analyze schema minification potential. Spawns MCPs, measures their schemas, and estimates ~40-60% byte savings from stripping verbose descriptions and examples.
- **`agent-lean budget start|tick|report|list`** — Session-level token spend tracking. Record per-turn schema costs, view cumulative reports with cache-adjusted pricing across Opus, Sonnet, Haiku, and GPT-4o.
- **Tool deduplication detection** — integrated into `optimize`. Warns when MCP servers duplicate built-in capabilities (e.g. `filesystem` MCP vs Claude Code's built-in Read/Write tools).

### New libraries

- `lib/auto-profile.js` — Keyword-based prompt intent detection and profile recommendation engine.
- `lib/schema-minifier.js` — JSON Schema minification: strips `$schema`, `$id`, `examples`, `default`, truncates descriptions to first sentence.
- `lib/dedup.js` — Overlap detection between MCP servers and built-in tool capabilities across all 4 supported AI tools.
- `lib/budget-tracker.js` — Session persistence with per-turn recording and multi-model cost calculation.

### Tests

- Expanded smoke tests from 6 to 21 covering all new modules.

## 0.3.0 — Multi-tool Adapter Layer

- Rename package `claude-lean` → `agent-lean`.
- `lib/adapters/` — per-tool adapters for Claude Code, Cursor, Windsurf, Codex.
- `measure`, `profile use`, `install` iterate every detected tool by default; `--tool <id>` targets one.
- Codex adapter uses `@iarna/toml` for TOML config read/write.
- `agent-lean search <cap>...` — find MCPs by capability and compose profiles.

## 0.2.0 — Exact Measurement + Proof

- `agent-lean measure --exact` — spawn MCPs, complete MCP handshake, measure real `tools/list` schema bytes.
- `npm run proof` — reproducibly measures 3 reference MCPs and writes `proof.json`.
- `docs/verify-with-mitmproxy.md` — end-to-end verification guide.
- Fix: en-US locale for number formatting.
- Fix: dollar savings formatted to 2 decimals.

## 0.1.0 — Initial Release

- 4 MCP profiles (minimal, git-only, research, full).
- 4 scoped agents (explorer, editor, researcher, git-worker).
- CLI: measure, profile list/use/save, diff.
- Auto-backup of config on profile switch.
- CI across Node 18/20/22.
