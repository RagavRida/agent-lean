const path = require('path');
const fs = require('fs');
const { loadProfile, listProfiles } = require('../lib/config');
const { estimateMcpTokens } = require('../lib/mcp-sizes');
const adapters = require('../lib/adapters');

function list() {
  const profiles = listProfiles();
  console.log('\nAvailable profiles:');
  console.log('─'.repeat(68));
  for (const name of profiles) {
    const p = loadProfile(name);
    const { total } = estimateMcpTokens(p.mcpServers || {});
    console.log(` ${name.padEnd(16)} ~${total.toLocaleString('en-US').padStart(6)} MCP tokens  — ${p.description || ''}`);
  }
  console.log('');
}

function use(name, opts = {}) {
  const profile = loadProfile(name);
  const targetId = opts.tool || 'all';
  const targets =
    targetId === 'all'
      ? adapters.detectInstalled()
      : [adapters.get(targetId)];

  if (targets.length === 0) {
    console.error(`No target tool found. Specify --tool <claude-code|cursor|windsurf|codex>.`);
    process.exit(1);
  }

  const { total } = estimateMcpTokens(profile.mcpServers || {});
  console.log(`\nApplying profile "${name}" to ${targets.length} tool(s):`);

  for (const a of targets) {
    const backup = a.setMcpServers(profile.mcpServers || {});
    console.log(`  ✓ ${a.displayName.padEnd(14)}  MCP cost now ~${total.toLocaleString('en-US')} tok/turn`);
    if (backup) console.log(`    backup: ${backup}`);
  }
  console.log('\nRestart the affected tool(s) for changes to take effect.\n');
}

function save(name, opts = {}) {
  const targetId = opts.tool;
  if (!targetId) {
    console.error('Usage: agent-lean profile save <name> --tool <claude-code|cursor|windsurf|codex>');
    process.exit(1);
  }
  const a = adapters.get(targetId);
  const current = a.getMcpServers();
  const dest = path.join(__dirname, '..', 'mcp-profiles', `${name}.json`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(
    dest,
    JSON.stringify(
      {
        name,
        description: `Saved from ${a.displayName} on ${new Date().toISOString().slice(0, 10)}`,
        mcpServers: current,
      },
      null,
      2
    ) + '\n'
  );
  console.log(`Saved current ${a.displayName} MCP config as profile: ${name} → ${dest}`);
}

function parseFlag(args, flag) {
  const i = args.indexOf(flag);
  if (i === -1) return undefined;
  return args[i + 1];
}

function profile(action, ...rest) {
  const tool = parseFlag(rest, '--tool');
  const positional = rest.filter((a, i) => a !== '--tool' && rest[i - 1] !== '--tool');

  switch (action) {
    case 'list':
      return list();
    case 'use':
      if (!positional[0]) return console.error('Usage: agent-lean profile use <name> [--tool <id>]');
      return use(positional[0], { tool });
    case 'save':
      if (!positional[0]) return console.error('Usage: agent-lean profile save <name> --tool <id>');
      return save(positional[0], { tool });
    default:
      console.log('Usage: agent-lean profile <list|use|save> [name] [--tool <id>]');
  }
}

module.exports = profile;
