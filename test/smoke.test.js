const assert = require('assert');
const { estimateMcpTokens, MCP_SIZES } = require('../lib/mcp-sizes');
const { listProfiles, loadProfile } = require('../lib/config');
const { detectNeededMcps, isPureCodeTask, recommendProfile } = require('../lib/auto-profile');
const { minifySchema, truncateDescription, minifyTools } = require('../lib/schema-minifier');
const { detectDuplicates } = require('../lib/dedup');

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

console.log('agent-lean smoke tests');
console.log('─'.repeat(60));

// === Original tests ===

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

// === Auto-profile tests ===

console.log('');
console.log('auto-profile tests');
console.log('─'.repeat(60));

run('detectNeededMcps finds github for PR-related prompt', () => {
  const { needed } = detectNeededMcps('create a PR for the auth refactor');
  assert.ok(needed.includes('github'), `expected github, got: ${needed.join(', ')}`);
});

run('detectNeededMcps finds brave-search for research prompt', () => {
  const { needed } = detectNeededMcps('search for the latest transformer papers');
  assert.ok(
    needed.includes('brave-search') || needed.includes('arxiv'),
    `expected search/arxiv, got: ${needed.join(', ')}`
  );
});

run('detectNeededMcps returns empty for pure code prompt', () => {
  const { needed } = detectNeededMcps('fix the CSS gradient on the hero section');
  assert.strictEqual(needed.length, 0, `expected 0 MCPs, got: ${needed.join(', ')}`);
});

run('isPureCodeTask returns true for styling task', () => {
  assert.ok(isPureCodeTask('fix the CSS color and font on the hero'));
});

run('isPureCodeTask returns false for git task', () => {
  assert.ok(!isPureCodeTask('create a PR for the auth branch'));
});

run('recommendProfile returns minimal for pure code tasks', () => {
  const rec = recommendProfile('refactor the button component styles');
  assert.strictEqual(rec.profile, 'minimal');
  assert.strictEqual(rec.tokens, 0);
});

run('recommendProfile returns git-only for git tasks', () => {
  const rec = recommendProfile('create a pull request for the feature branch');
  assert.ok(
    ['git-only', 'full'].includes(rec.profile),
    `expected git-related profile, got: ${rec.profile}`
  );
});

// === Schema minifier tests ===

console.log('');
console.log('schema-minifier tests');
console.log('─'.repeat(60));

run('truncateDescription keeps short descriptions', () => {
  const result = truncateDescription('A short desc');
  assert.strictEqual(result, 'A short desc');
});

run('truncateDescription truncates at first sentence', () => {
  const result = truncateDescription('First sentence. Second sentence. Third sentence.');
  assert.strictEqual(result, 'First sentence.');
});

run('truncateDescription handles very long text', () => {
  const long = 'A'.repeat(200);
  const result = truncateDescription(long);
  assert.ok(result.length <= 80, `expected <= 80 chars, got ${result.length}`);
});

run('minifySchema strips examples and $schema', () => {
  const schema = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    description: 'A tool that does things. It has many features and capabilities.',
    examples: [{ foo: 'bar' }],
    properties: {
      name: { type: 'string', description: 'The name. It is used for identification purposes.', default: 'test' },
    },
  };
  const result = minifySchema(schema);
  assert.strictEqual(result.$schema, undefined);
  assert.strictEqual(result.examples, undefined);
  assert.ok(result.properties.name.default === undefined);
  assert.ok(result.description.length < schema.description.length);
});

run('minifyTools reduces byte count', () => {
  const tools = [
    {
      name: 'test_tool',
      description: 'A very long description that explains everything about this tool in great detail. It does many things and has many parameters.',
      inputSchema: {
        type: 'object',
        $schema: 'http://json-schema.org/draft-07/schema#',
        description: 'Input schema with lots of metadata and extra info that is not strictly needed.',
        examples: [{ a: 1 }],
        properties: {
          param1: { type: 'string', description: 'First parameter. Used for the primary input value.', default: 'hello' },
          param2: { type: 'number', description: 'Second parameter. A numeric value for computation.' },
        },
      },
    },
  ];
  const result = minifyTools(tools);
  assert.ok(result.minifiedBytes < result.originalBytes, 'minified should be smaller');
  assert.ok(result.savedBytes > 0, 'should have positive savings');
  assert.ok(result.savedTokens > 0, 'should save tokens');
});

// === Dedup tests ===

console.log('');
console.log('dedup tests');
console.log('─'.repeat(60));

run('detectDuplicates finds filesystem overlap with claude-code', () => {
  const dupes = detectDuplicates('claude-code', { filesystem: {} });
  assert.strictEqual(dupes.length, 1);
  assert.strictEqual(dupes[0].mcp, 'filesystem');
  assert.ok(dupes[0].wastedTokens > 0);
});

run('detectDuplicates returns empty for no overlaps', () => {
  const dupes = detectDuplicates('claude-code', { github: {} });
  assert.strictEqual(dupes.length, 0);
});

run('detectDuplicates handles unknown tool gracefully', () => {
  const dupes = detectDuplicates('unknown-tool', { filesystem: {} });
  assert.strictEqual(dupes.length, 0);
});

// === Done ===

console.log('');
console.log('─'.repeat(60));
if (process.exitCode) {
  console.log('FAILED');
} else {
  console.log('ALL PASSED');
}
