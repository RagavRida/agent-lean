---
description: Install a curated MIT-licensed output-savings skill (caveman, caveman-compress)
argument-hint: [skill-name | --list]
---

Given `$ARGUMENTS`:

- If empty or `--list`: run `npx -y agent-lean install --list` and present the skills table.
- Otherwise: run `npx -y agent-lean install $ARGUMENTS` and confirm the install path + restart reminder.

The skill is downloaded to `~/.claude/skills/<name>/`. Remind the user:
- All bundled skills are MIT-licensed with attribution preserved.
- Claude Code must be restarted for the skill to become available.
- Upstream authors keep all credit (links in README).
