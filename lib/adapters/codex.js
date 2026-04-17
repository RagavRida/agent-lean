const fs = require('fs');
const path = require('path');
const os = require('os');
const toml = require('@iarna/toml');

// Codex CLI (OpenAI) stores config in ~/.codex/config.toml
const CONFIG_PATH = path.join(os.homedir(), '.codex', 'config.toml');
const USER_SKILLS_DIR = path.join(os.homedir(), '.codex', 'skills');
const BACKUPS_DIR = path.join(os.homedir(), '.agent-lean-backups');

function readToml(p) {
  if (!fs.existsSync(p)) return null;
  return toml.parse(fs.readFileSync(p, 'utf8'));
}

function writeToml(p, obj) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, toml.stringify(obj));
}

module.exports = {
  id: 'codex',
  displayName: 'Codex',
  configPath: CONFIG_PATH,
  skillsDir: USER_SKILLS_DIR,

  isInstalled() {
    return fs.existsSync(path.join(os.homedir(), '.codex'));
  },

  getMcpServers() {
    const cfg = readToml(CONFIG_PATH);
    return cfg?.mcp_servers || {};
  },

  setMcpServers(servers) {
    const current = readToml(CONFIG_PATH) || {};
    const backup = this.backup();
    const next = { ...current, mcp_servers: servers };
    writeToml(CONFIG_PATH, next);
    return backup;
  },

  backup() {
    if (!fs.existsSync(CONFIG_PATH)) return null;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dest = path.join(BACKUPS_DIR, `codex-${stamp}.toml`);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(CONFIG_PATH, dest);
    return dest;
  },

  rulesPaths(projectDir = process.cwd()) {
    const candidates = [
      path.join(projectDir, 'AGENTS.md'),
      path.join(os.homedir(), '.codex', 'AGENTS.md'),
    ];
    return candidates.filter((p) => fs.existsSync(p));
  },

  skillDestination(skillName) {
    return path.join(USER_SKILLS_DIR, skillName);
  },
};
