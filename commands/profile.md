---
description: List or switch MCP profiles (minimal, git-only, research, full)
argument-hint: [list|use <name>|save <name>]
---

Given the arguments `$ARGUMENTS`:

- If empty or `list`: run `npx -y agent-lean profile list` and summarize.
- If `use <name>`: run `npx -y agent-lean profile use <name>` and confirm the backup path + restart reminder.
- If `save <name>`: run `npx -y agent-lean profile save <name>`.

After any switch, remind the user to restart Claude Code for the change to apply. Never switch profiles without explicit user action — always echo the exact profile being applied before running.
