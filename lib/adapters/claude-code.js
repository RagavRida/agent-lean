const fs = require('fs');
const path = require('path');
const os = require('os');

const CONFIG_PATH = path.join(os.homedir(), '.claude.json');
const SKILLS_DIR = path.join(os.homedir(), '.claude', 'skills');
const USER_CLAUDE_MD = path.join(os.homedir(), '.claude', 'CLAUDE.md');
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
  id: 'claude-code',
  displayName: 'Claude Code',
  configPath: CONFIG_PATH,
  skillsDir: SKILLS_DIR,

  isInstalled() {
    return fs.existsSync(CONFIG_PATH) || fs.existsSync(USER_CLAUDE_MD);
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
    const dest = path.join(BACKUPS_DIR, `claude-code-${stamp}.json`);
    writeJson(dest, cfg);
    return dest;
  },

  rulesPaths(projectDir = process.cwd()) {
    return [
      path.join(projectDir, 'CLAUDE.md'),
      USER_CLAUDE_MD,
      path.join(
        os.homedir(),
        '.claude',
        'projects',
        projectDir.replace(/\//g, '-'),
        'memory',
        'MEMORY.md'
      ),
    ];
  },

  skillDestination(skillName) {
    return path.join(SKILLS_DIR, skillName);
  },
};
