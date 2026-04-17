const { loadProfile } = require('../lib/config');
const { estimateMcpTokens } = require('../lib/mcp-sizes');

function diff(a, b) {
  if (!a || !b) {
    console.error('Usage: claude-lean diff <profile-a> <profile-b>');
    process.exit(1);
  }

  const profA = loadProfile(a);
  const profB = loadProfile(b);

  const { total: totalA } = estimateMcpTokens(profA.mcpServers || {});
  const { total: totalB } = estimateMcpTokens(profB.mcpServers || {});

  const savings = totalA - totalB;
  const pctChange = totalA === 0 ? 0 : Math.round((savings / totalA) * 100);

  console.log(`\nDiff: ${a} → ${b}`);
  console.log('─'.repeat(50));
  console.log(`  ${a.padEnd(16)} ~${totalA.toLocaleString('en-US')} tokens/turn`);
  console.log(`  ${b.padEnd(16)} ~${totalB.toLocaleString('en-US')} tokens/turn`);
  console.log('─'.repeat(50));
  if (savings > 0) {
    console.log(`  Savings:         ~${savings.toLocaleString('en-US')} tokens/turn (-${pctChange}%)`);
  } else if (savings < 0) {
    console.log(`  Increase:        ~${Math.abs(savings).toLocaleString('en-US')} tokens/turn (+${Math.abs(pctChange)}%)`);
  } else {
    console.log(`  No change`);
  }

  const turnsPerSession = 20;
  const sessionSavings = savings * turnsPerSession;
  if (savings > 0) {
    console.log(`\n  Over a ${turnsPerSession}-turn session: ~${sessionSavings.toLocaleString('en-US')} tokens saved`);
    const costPer1M = 15;
    const usd = ((sessionSavings / 1_000_000) * costPer1M).toFixed(2);
    console.log(`  At Opus input rate ($${costPer1M}/M): ~$${usd} per session`);
  }
  console.log('');
}

module.exports = diff;
