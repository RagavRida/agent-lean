const fs = require('fs');
const path = require('path');
const os = require('os');

// Windsurf stores MCP config under ~/.codeium/windsurf/
const CONFIG_PATH = path.join(os.homedir(), '.codeium', 'windsurf', 'mcp_config.json');
const USER_SKILLS_DIR = path.join(os.homedir(), '.windsurf', 'skills');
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
  id: 'windsurf',
  displayName: 'Windsurf',
  configPath: CONFIG_PATH,
  skillsDir: USER_SKILLS_DIR,

  isInstalled() {
    return fs.existsSync(path.join(os.homedir(), '.codeium', 'windsurf'));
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
    const dest = path.join(BACKUPS_DIR, `windsurf-${stamp}.json`);
    writeJson(dest, cfg);
    return dest;
  },

  rulesPaths(projectDir = process.cwd()) {
    const rulesDir = path.join(projectDir, '.windsurf', 'rules');
    if (!fs.existsSync(rulesDir)) return [];
    return fs
      .readdirSync(rulesDir)
      .filter((f) => f.endsWith('.md'))
      .map((f) => path.join(rulesDir, f));
  },

  skillDestination(skillName) {
    return path.join(USER_SKILLS_DIR, skillName);
  },
};
