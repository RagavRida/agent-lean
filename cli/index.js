#!/usr/bin/env node

const measure = require('./measure');
const profile = require('./profile');
const diff = require('./diff');
const install = require('./install');
const search = require('./search');

const [, , cmd, ...args] = process.argv;

const HELP = `
agent-lean — cut input + output tokens across Claude Code, Cursor, Windsurf, Codex

Usage:
  agent-lean measure [--exact]                           Measure MCP cost across detected tools
  agent-lean measure --memory                            Measure CLAUDE.md + user memory cost
  agent-lean profile list                                List bundled MCP profiles
  agent-lean profile use <name> [--tool <id>|all]        Apply profile (backs up current)
  agent-lean profile save <name> --tool <id>             Save current MCP config as a named profile
  agent-lean diff <a> <b>                                Compare two profiles
  agent-lean search <cap>...                             Find MCPs by capability (pdf, tex, db, ...)
  agent-lean search <cap>... --make <profile-name>       Compose a profile from matches
  agent-lean install --list                              List installable output-savings skills
  agent-lean install <skill> [--tool <id>|all]           Install a skill (e.g. caveman)

Supported tools: claude-code, cursor, windsurf, codex  (use "all" or omit to apply to every detected)
Profiles included: minimal, git-only, research, full
Skills included:   caveman, caveman-compress

Examples:
  agent-lean measure
  agent-lean measure --exact
  agent-lean profile use minimal
  agent-lean profile use git-only --tool cursor
  agent-lean install caveman
  agent-lean diff full minimal
`;

function main() {
  switch (cmd) {
    case 'measure':
      return measure({
        exact: args.includes('--exact'),
        memory: args.includes('--memory'),
      });
    case 'profile':
      return profile(args[0], ...args.slice(1));
    case 'diff':
      return diff(args[0], args[1]);
    case 'install':
      return install(args[0], ...args.slice(1));
    case 'search':
      return search(...args);
    case '--help':
    case '-h':
    case 'help':
    case undefined:
      return console.log(HELP);
    default:
      console.error(`Unknown command: ${cmd}`);
      console.log(HELP);
      process.exit(1);
  }
}

main();
