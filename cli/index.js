#!/usr/bin/env node

const measure = require('./measure');
const profile = require('./profile');
const diff = require('./diff');
const install = require('./install');
const search = require('./search');
const optimize = require('./optimize');
const budget = require('./budget');
const minify = require('./minify');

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
  agent-lean optimize "<prompt>" [--apply] [--tool <id>] Smart profile recommendation from prompt
  agent-lean minify [--tool <id>]                        Analyze schema minification savings
  agent-lean budget start [--model opus|sonnet|haiku]    Start tracking session token spend
  agent-lean budget tick <session-id>                    Record a turn
  agent-lean budget report <session-id> [--cache 0-100]  Show session cost report
  agent-lean budget list                                 List all tracked sessions

Supported tools: claude-code, cursor, windsurf, codex  (use "all" or omit to apply to every detected)
Profiles included: minimal, git-only, research, full
Skills included:   caveman, caveman-compress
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
    case 'optimize':
      return optimize(...args);
    case 'minify':
      return minify(...args);
    case 'budget':
      return budget(args[0], ...args.slice(1));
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
