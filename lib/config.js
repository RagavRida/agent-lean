const fs = require('fs');
const path = require('path');
const os = require('os');

const HOME = os.homedir();
const CLAUDE_CONFIG_PATH = path.join(HOME, '.claude.json');
const PROFILES_DIR = path.join(__dirname, '..', 'mcp-profiles');
const BACKUPS_DIR = path.join(HOME, '.claude-lean-backups');

function readJson(p) {
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJson(p, obj) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n');
}

function loadProfile(name) {
  const p = path.join(PROFILES_DIR, `${name}.json`);
  const data = readJson(p);
  if (!data) throw new Error(`Profile not found: ${name}`);
  return data;
}

function listProfiles() {
  if (!fs.existsSync(PROFILES_DIR)) return [];
  return fs
    .readdirSync(PROFILES_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''));
}

function backupClaudeConfig() {
  const config = readJson(CLAUDE_CONFIG_PATH);
  if (!config) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = path.join(BACKUPS_DIR, `claude-config-${stamp}.json`);
  writeJson(dest, config);
  return dest;
}

module.exports = {
  CLAUDE_CONFIG_PATH,
  PROFILES_DIR,
  BACKUPS_DIR,
  readJson,
  writeJson,
  loadProfile,
  listProfiles,
  backupClaudeConfig,
};
