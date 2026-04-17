#!/usr/bin/env node

const measure = require('./measure');
const profile = require('./profile');
const diff = require('./diff');

const [, , cmd, ...args] = process.argv;

const HELP = `
claude-lean — cut tool-schema tokens in Claude Code

Usage:
  claude-lean measure [--exact]            Show current MCP token cost
                                           --exact spawns MCPs and measures real schemas
  claude-lean profile list                 List available profiles
  claude-lean profile use <name>           Switch to a profile (backs up current)
  claude-lean profile save <name>          Save current MCP config as a named profile
  claude-lean diff <a> <b>                 Compare two profiles

Profiles included: minimal, git-only, research, full

Examples:
  claude-lean measure
  claude-lean measure --exact
  claude-lean profile use minimal
  claude-lean diff full minimal
`;

function main() {
  switch (cmd) {
    case 'measure':
      return measure({ exact: args.includes('--exact') });
    case 'profile':
      return profile(args[0], args[1]);
    case 'diff':
      return diff(args[0], args[1]);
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
