const claudeCode = require('./claude-code');
const cursor = require('./cursor');
const windsurf = require('./windsurf');
const codex = require('./codex');

const ADAPTERS = {
  'claude-code': claudeCode,
  cursor,
  windsurf,
  codex,
};

function detectInstalled() {
  return Object.values(ADAPTERS).filter((a) => a.isInstalled());
}

function get(id) {
  const a = ADAPTERS[id];
  if (!a) throw new Error(`Unknown adapter: ${id}. Available: ${Object.keys(ADAPTERS).join(', ')}`);
  return a;
}

function all() {
  return Object.values(ADAPTERS);
}

module.exports = { ADAPTERS, detectInstalled, get, all };
