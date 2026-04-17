const { readJson, CLAUDE_CONFIG_PATH } = require('../lib/config');
const { estimateMcpTokens } = require('../lib/mcp-sizes');

function measure() {
  const config = readJson(CLAUDE_CONFIG_PATH);
  if (!config) {
    console.error(`No Claude config found at ${CLAUDE_CONFIG_PATH}`);
    process.exit(1);
  }

  const mcpServers = config.mcpServers || {};
  const { total, breakdown } = estimateMcpTokens(mcpServers);

  console.log('\nClaude Code MCP Token Estimate');
  console.log('─'.repeat(50));

  if (breakdown.length === 0) {
    console.log('No MCP servers configured.');
  } else {
    breakdown
      .sort((a, b) => b.tokens - a.tokens)
      .forEach(({ name, tokens, known }) => {
        const flag = known ? ' ' : '?';
        console.log(` ${flag} ${name.padEnd(24)} ~${tokens.toLocaleString()} tokens`);
      });
  }

  console.log('─'.repeat(50));
  console.log(` Total MCP schema cost:    ~${total.toLocaleString()} tokens/turn`);
  console.log(` Core Claude Code tools:   ~8,000 tokens/turn (always loaded)`);
  console.log(` Estimated per-turn base:  ~${(total + 8000).toLocaleString()} tokens`);
  console.log('');
  console.log(' Note: "?" indicates an unknown MCP server estimated at 8K tokens.');
  console.log(' Run `claude-lean profile list` to see available lean profiles.');
  console.log('');
}

module.exports = measure;
