const path = require('path');
const fs = require('fs');
const { searchByCaps, composeProfile, REGISTRY } = require('../lib/mcp-registry');

function parseFlag(args, flag) {
  const i = args.indexOf(flag);
  if (i === -1) return undefined;
  return args[i + 1];
}

function search(...args) {
  // Separate flags from positional caps
  const flagNames = ['--make', '--out'];
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (flagNames.includes(a)) {
      i++; // skip flag value
      continue;
    }
    positional.push(a);
  }

  if (positional.length === 0) {
    console.log('\nKnown capabilities (pass one or more as args):');
    const allCaps = new Set();
    for (const e of Object.values(REGISTRY)) e.caps.forEach((c) => allCaps.add(c));
    console.log('  ' + [...allCaps].sort().join(', '));
    console.log('\nExamples:');
    console.log('  agent-lean search pdf tex bib');
    console.log('  agent-lean search pdf tex --make paper-profile');
    console.log('');
    return;
  }

  const hits = searchByCaps(positional);
  if (hits.length === 0) {
    console.log(`No MCPs match: ${positional.join(', ')}`);
    return;
  }

  console.log(`\nMCPs matching: ${positional.join(', ')}`);
  console.log('─'.repeat(72));
  for (const h of hits) {
    const tokStr = `~${h.tokens.toLocaleString('en-US')} tok`;
    console.log(
      `  ${h.name.padEnd(14)} ${tokStr.padStart(12)}  [${h.matched.join(',')}]  — ${h.description}`
    );
  }

  const makeName = parseFlag(args, '--make');
  if (makeName) {
    const picks = hits.map((h) => h.name);
    const profile = composeProfile(picks, { profileName: makeName });
    const outDir = parseFlag(args, '--out') || path.join(__dirname, '..', 'mcp-profiles');
    const dest = path.join(outDir, `${makeName}.json`);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(dest, JSON.stringify(profile, null, 2) + '\n');
    console.log(
      `\nComposed profile "${makeName}" with ${picks.length} MCPs (~${profile.estimatedTokens.toLocaleString('en-US')} tok/turn)`
    );
    console.log(`  → ${dest}`);
    console.log(`\nApply with:  agent-lean profile use ${makeName}\n`);
  } else {
    console.log('\nTip: add --make <name> to save these as a profile.\n');
  }
}

module.exports = search;
