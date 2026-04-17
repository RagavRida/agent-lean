---
description: Measure current Claude Code token footprint (MCP schemas + memory)
---

Run these two commands via Bash and present a clean combined summary:

1. `npx -y agent-lean measure` — MCP tool-schema token cost (static estimate)
2. `npx -y agent-lean measure --memory` — CLAUDE.md and user memory cost

Then report:
- Total per-turn input tokens consumed by tool schemas + memory
- Largest contributor
- Whether `codebase-memory` is detected
- One concrete recommendation (switch profile / trim memory / install caveman)

Keep the summary under 15 lines. The goal is actionable visibility, not a data dump.
