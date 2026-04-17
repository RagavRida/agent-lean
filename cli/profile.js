const {
  readJson,
  writeJson,
  loadProfile,
  listProfiles,
  backupClaudeConfig,
  CLAUDE_CONFIG_PATH,
} = require('../lib/config');
const { estimateMcpTokens } = require('../lib/mcp-sizes');

function list() {
  const profiles = listProfiles();
  console.log('\nAvailable profiles:');
  console.log('─'.repeat(50));
  for (const name of profiles) {
    const p = loadProfile(name);
    const { total } = estimateMcpTokens(p.mcpServers || {});
    console.log(` ${name.padEnd(16)} ~${total.toLocaleString('en-US').padStart(6)} MCP tokens  — ${p.description || ''}`);
  }
  console.log('');
}

function use(name) {
  const profile = loadProfile(name);
  const currentConfig = readJson(CLAUDE_CONFIG_PATH) || {};
  const backupPath = backupClaudeConfig();

  const newConfig = { ...currentConfig, mcpServers: profile.mcpServers || {} };
  writeJson(CLAUDE_CONFIG_PATH, newConfig);

  const { total } = estimateMcpTokens(profile.mcpServers || {});
  console.log(`\nSwitched to profile: ${name}`);
  console.log(`  MCP schema cost now: ~${total.toLocaleString('en-US')} tokens/turn`);
  if (backupPath) console.log(`  Previous config backed up to: ${backupPath}`);
  console.log('\nRestart Claude Code for changes to take effect.\n');
}

function save(name) {
  const fs = require('fs');
  const path = require('path');
  const currentConfig = readJson(CLAUDE_CONFIG_PATH);
  if (!currentConfig) {
    console.error('No Claude config to save.');
    process.exit(1);
  }
  const dest = path.join(__dirname, '..', 'mcp-profiles', `${name}.json`);
  writeJson(dest, {
    name,
    description: `Saved from current config on ${new Date().toISOString().slice(0, 10)}`,
    mcpServers: currentConfig.mcpServers || {},
  });
  console.log(`Saved current MCP config as profile: ${name} → ${dest}`);
}

function profile(action, arg) {
  switch (action) {
    case 'list':
      return list();
    case 'use':
      if (!arg) return console.error('Usage: claude-lean profile use <name>');
      return use(arg);
    case 'save':
      if (!arg) return console.error('Usage: claude-lean profile save <name>');
      return save(arg);
    default:
      console.log('Usage: claude-lean profile <list|use|save> [name]');
  }
}

module.exports = profile;
