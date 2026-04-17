const assert = require('assert');
const { estimateMcpTokens, MCP_SIZES } = require('../lib/mcp-sizes');
const { listProfiles, loadProfile } = require('../lib/config');

function run(name, fn) {
  try {
    fn();
    console.log(`  ok  ${name}`);
  } catch (err) {
    console.error(`  FAIL ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('claude-lean smoke tests');
console.log('─'.repeat(40));

run('estimateMcpTokens returns 0 for empty config', () => {
  const { total } = estimateMcpTokens({});
  assert.strictEqual(total, 0);
});

run('estimateMcpTokens counts known MCPs', () => {
  const { total } = estimateMcpTokens({ github: {}, fetch: {} });
  assert.strictEqual(total, MCP_SIZES.github + MCP_SIZES.fetch);
});

run('estimateMcpTokens handles unknown MCPs', () => {
  const { total, breakdown } = estimateMcpTokens({ 'my-custom-mcp': {} });
  assert.strictEqual(total, 8000);
  assert.strictEqual(breakdown[0].known, false);
});

run('all profiles load without error', () => {
  const profiles = listProfiles();
  assert.ok(profiles.length >= 4, 'expected at least 4 profiles');
  for (const name of profiles) {
    const p = loadProfile(name);
    assert.ok(p.name, `profile ${name} missing name field`);
    assert.ok(typeof p.mcpServers === 'object', `profile ${name} missing mcpServers`);
  }
});

run('minimal profile has zero MCP cost', () => {
  const p = loadProfile('minimal');
  const { total } = estimateMcpTokens(p.mcpServers);
  assert.strictEqual(total, 0);
});

run('full profile costs more than minimal', () => {
  const full = loadProfile('full');
  const minimal = loadProfile('minimal');
  const fullTotal = estimateMcpTokens(full.mcpServers).total;
  const minTotal = estimateMcpTokens(minimal.mcpServers).total;
  assert.ok(fullTotal > minTotal, 'full should be larger than minimal');
});

console.log('─'.repeat(40));
if (process.exitCode) {
  console.log('FAILED');
} else {
  console.log('PASSED');
}
