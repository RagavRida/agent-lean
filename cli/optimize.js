// CLI command: agent-lean optimize <prompt>
// Analyzes a prompt, recommends a profile, shows dedup warnings,
// and optionally applies the recommended profile.

const { recommendProfile, detectNeededMcps, isPureCodeTask } = require('../lib/auto-profile');
const { deduplicationReport } = require('../lib/dedup');
const { estimateMcpTokens } = require('../lib/mcp-sizes');
const adapters = require('../lib/adapters');

function parseFlag(args, flag) {
  const i = args.indexOf(flag);
  if (i === -1) return undefined;
  return args[i + 1];
}

async function optimize(...args) {
  const apply = args.includes('--apply');
  const toolId = parseFlag(args, '--tool');
  const positional = args.filter(
    (a, i) => !a.startsWith('--') && args[i - 1] !== '--tool'
  );
  const prompt = positional.join(' ');

  if (!prompt) {
    console.log(`
Usage: agent-lean optimize "<your task prompt>" [--apply] [--tool <id>]

Analyzes your task and recommends the leanest MCP profile.
Add --apply to auto-switch to the recommended profile.

Examples:
  agent-lean optimize "fix the CSS gradient on the hero"
  agent-lean optimize "create a PR for the auth refactor" --apply
  agent-lean optimize "search arxiv for transformer papers"
`);
    return;
  }

  console.log('\nagent-lean — Smart Profile Optimizer');
  console.log('═'.repeat(60));
  console.log(`  Prompt: "${prompt.length > 50 ? prompt.slice(0, 47) + '...' : prompt}"`);
  console.log('');

  // 1. Detect needed MCPs
  const { needed, confidence } = detectNeededMcps(prompt);
  const pureCode = isPureCodeTask(prompt);

  if (pureCode) {
    console.log('  🎯 Task type:  PURE CODE (no MCP servers needed)');
  } else if (needed.length === 0) {
    console.log('  🎯 Task type:  GENERAL (no specific MCP signals detected)');
  } else {
    console.log('  🎯 Detected MCP needs:');
    for (const n of needed) {
      const conf = confidence.get(n);
      const bar = '█'.repeat(Math.round(conf * 10)).padEnd(10, '░');
      console.log(`     ${n.padEnd(18)} ${bar} ${Math.round(conf * 100)}%`);
    }
  }
  console.log('');

  // 2. Recommend profile
  const rec = recommendProfile(prompt);
  const { total: fullTotal } = estimateMcpTokens(
    require('../lib/config').loadProfile('full').mcpServers || {}
  );

  console.log('  📋 Recommended profile: ' + rec.profile);
  console.log(`     MCP cost: ~${rec.tokens.toLocaleString('en-US')} tokens/turn`);
  if (rec.savings !== null && rec.savings > 0) {
    console.log(`     Savings vs full: ~${rec.savings.toLocaleString('en-US')} tokens/turn (-${Math.round((rec.savings / fullTotal) * 100)}%)`);
    const sessionSavings = rec.savings * 20;
    const usd = ((sessionSavings / 1_000_000) * 15).toFixed(2);
    console.log(`     Over 20 turns (Opus): ~$${usd} saved`);
  }
  console.log(`     Reason: ${rec.reason}`);
  console.log('');

  // 3. Deduplication check
  const detected = toolId ? [adapters.get(toolId)] : adapters.detectInstalled();
  if (detected.length > 0) {
    const { reports, totalWasted } = deduplicationReport(detected);
    if (reports.length > 0) {
      console.log('  ⚠️  Duplicate tool warnings:');
      for (const r of reports) {
        for (const d of r.duplicates) {
          console.log(`     ${r.tool}: ${d.mcp} overlaps with: ${d.overlaps.join(', ')}`);
          console.log(`       → ~${d.wastedTokens.toLocaleString('en-US')} tok/turn potentially wasted`);
          if (d.note) console.log(`       ℹ ${d.note}`);
        }
      }
      console.log(`     Total duplicate waste: ~${totalWasted.toLocaleString('en-US')} tok/turn`);
      console.log('');
    }
  }

  // 4. Apply if requested
  if (apply) {
    const targets = detected;
    if (targets.length === 0) {
      console.log('  ✗ No tools detected. Cannot apply profile.\n');
      return;
    }

    const profile = require('../lib/config').loadProfile(rec.profile);
    console.log(`  Applying profile "${rec.profile}" to ${targets.length} tool(s)...`);
    for (const a of targets) {
      const backup = a.setMcpServers(profile.mcpServers || {});
      console.log(`  ✓ ${a.displayName.padEnd(14)}  MCP cost now ~${rec.tokens.toLocaleString('en-US')} tok/turn`);
      if (backup) console.log(`    backup: ${backup}`);
    }
    console.log('\n  Restart the affected tool(s) for changes to take effect.\n');
  } else {
    console.log('  💡 Add --apply to auto-switch to this profile.');
    console.log(`     agent-lean optimize "${prompt.slice(0, 30)}..." --apply\n`);
  }
}

module.exports = optimize;
