const fs = require('fs');
const path = require('path');
const os = require('os');

const CONFIG_PATH = path.join(os.homedir(), '.cursor', 'mcp.json');
const USER_SKILLS_DIR = path.join(os.homedir(), '.cursor', 'skills');
const BACKUPS_DIR = path.join(os.homedir(), '.agent-lean-backups');

function readJson(p) {
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJson(p, obj) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n');
}

module.exports = {
  id: 'cursor',
  displayName: 'Cursor',
  configPath: CONFIG_PATH,
  skillsDir: USER_SKILLS_DIR,

  isInstalled() {
    return fs.existsSync(path.join(os.homedir(), '.cursor'));
  },

  getMcpServers() {
    const cfg = readJson(CONFIG_PATH);
    return cfg?.mcpServers || {};
  },

  setMcpServers(servers) {
    const current = readJson(CONFIG_PATH) || {};
    const backup = this.backup();
    writeJson(CONFIG_PATH, { ...current, mcpServers: servers });
    return backup;
  },

  backup() {
    const cfg = readJson(CONFIG_PATH);
    if (!cfg) return null;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dest = path.join(BACKUPS_DIR, `cursor-${stamp}.json`);
    writeJson(dest, cfg);
    return dest;
  },

  rulesPaths(projectDir = process.cwd()) {
    const rulesDir = path.join(projectDir, '.cursor', 'rules');
    if (!fs.existsSync(rulesDir)) return [];
    return fs
      .readdirSync(rulesDir)
      .filter((f) => f.endsWith('.mdc') || f.endsWith('.md'))
      .map((f) => path.join(rulesDir, f));
  },

  skillDestination(skillName) {
    return path.join(USER_SKILLS_DIR, skillName);
  },
};
