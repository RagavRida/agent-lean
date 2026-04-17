// Live integration test: spawns a real MCP server and verifies measurement.
// Uses @modelcontextprotocol/server-everything — the reference/demo server that needs no auth.
// Skipped in regular `npm test` because it requires network (npx download) and takes ~20s.
// Run manually: `node test/exact.live.js`

const { measureMcp } = require('../lib/mcp-measure');

async function main() {
  console.log('Live MCP measurement test');
  console.log('─'.repeat(50));
  console.log('Spawning @modelcontextprotocol/server-everything via npx...');
  console.log('(first run may take ~20s to download the package)\n');

  const result = await measureMcp('everything', {
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-everything'],
  });

  console.log(JSON.stringify(result, null, 2));

  if (!result.ok) {
    console.error('\nFAIL — measurement did not complete');
    process.exit(1);
  }
  if (result.toolCount < 1) {
    console.error('\nFAIL — expected at least 1 tool, got', result.toolCount);
    process.exit(1);
  }
  if (result.tokens < 100) {
    console.error('\nFAIL — token count suspiciously low:', result.tokens);
    process.exit(1);
  }

  console.log('\nPASS — measured', result.toolCount, 'tools,', result.bytes, 'bytes, ~', result.tokens, 'tokens');
}

main().catch((err) => {
  console.error('crashed:', err);
  process.exit(1);
});
