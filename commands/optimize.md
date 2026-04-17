---
description: Full token-optimization flow — measure, recommend, apply (with user consent)
---

Run the complete agent-lean optimization flow:

**Step 1 — Measure (read-only)**
- `npx -y agent-lean measure` (MCP cost)
- `npx -y agent-lean measure --memory` (memory cost)
- Total current per-turn input cost.

**Step 2 — Diagnose**
Identify the biggest savings opportunity:
- >10K MCP tokens? Recommend a leaner profile.
- >3K memory tokens? Recommend auditing `CLAUDE.md` and memory files.
- No caveman/compression skill installed? Recommend installing one.

**Step 3 — Recommend**
Present a ranked list of actions with expected savings per turn. Do NOT apply any changes yet.

**Step 4 — Ask**
Ask the user which recommendations to apply. Apply only explicitly approved changes, one at a time.

**Step 5 — Verify**
After each change, re-run `npx -y agent-lean measure` and show before/after.

Never skip Step 4. This command is advisory-first. The user stays in control.
