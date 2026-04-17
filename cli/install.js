const fs = require('fs');
const path = require('path');
const https = require('https');
const { SKILLS } = require('../lib/skills-registry');
const adapters = require('../lib/adapters');

function fetchText(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { 'User-Agent': 'agent-lean' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return resolve(fetchText(res.headers.location));
        }
        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve(body));
      })
      .on('error', reject);
  });
}

function list() {
  console.log('\nInstallable skills (curated, MIT-licensed):');
  console.log('─'.repeat(68));
  for (const [name, meta] of Object.entries(SKILLS)) {
    console.log(` ${name.padEnd(20)} ${meta.license.padEnd(6)} ${meta.source}`);
    console.log(`   ${meta.description}`);
  }
  console.log('\n Install: agent-lean install <name> [--tool <id>|all]');
  console.log(' Target tools: claude-code, cursor, windsurf, codex, or "all" (default)\n');
}

async function install(name, opts = {}) {
  const skill = SKILLS[name];
  if (!skill) {
    console.error(`Unknown skill: ${name}`);
    console.error('Run `agent-lean install --list` to see available skills.');
    process.exit(1);
  }

  const targetId = opts.tool || 'all';
  const targets =
    targetId === 'all' ? adapters.detectInstalled() : [adapters.get(targetId)];
  if (targets.length === 0) {
    console.error('No target tools detected. Specify --tool <id>.');
    process.exit(1);
  }

  console.log(`\nInstalling ${name} (${skill.source}, ${skill.license}) to ${targets.length} tool(s)...`);

  // Fetch each file once, then copy to each target
  const contents = {};
  for (const f of skill.files) {
    process.stdout.write(`  ↓ ${f.dest}... `);
    try {
      contents[f.dest] = await fetchText(f.url);
      console.log(`${Buffer.byteLength(contents[f.dest], 'utf8')} bytes`);
    } catch (err) {
      console.log(`FAILED: ${err.message}`);
      process.exit(1);
    }
  }

  for (const a of targets) {
    const skillRoot = a.skillDestination(name);
    for (const f of skill.files) {
      const dest = path.join(a.skillsDir, f.dest);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, contents[f.dest]);
    }
    console.log(`  ✓ ${a.displayName.padEnd(14)}  → ${skillRoot.replace(process.env.HOME || '~', '~')}`);
  }

  console.log(`\n Upstream: ${skill.homepage}`);
  console.log(' Restart the tool(s) for the skill to become available.\n');
}

function parseFlag(args, flag) {
  const i = args.indexOf(flag);
  if (i === -1) return undefined;
  return args[i + 1];
}

function cmd(sub, ...args) {
  if (sub === '--list' || sub === 'list' || !sub) return list();
  const tool = parseFlag(args, '--tool');
  return install(sub, { tool });
}

module.exports = cmd;
