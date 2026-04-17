# Changelog

## Unreleased

- `claude-lean measure --exact` — spawns configured MCP servers, completes the MCP handshake, measures real `tools/list` schema bytes. Falls back to static estimate on handshake failure.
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
