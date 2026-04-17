const { readJson, CLAUDE_CONFIG_PATH } = require('../lib/config');
const { estimateMcpTokens } = require('../lib/mcp-sizes');
const { measureAll, CHARS_PER_TOKEN } = require('../lib/mcp-measure');

async function measure(opts = {}) {
  const config = readJson(CLAUDE_CONFIG_PATH);
  if (!config) {
    console.error(`No Claude config found at ${CLAUDE_CONFIG_PATH}`);
    process.exit(1);
  }

  const mcpServers = config.mcpServers || {};
  const serverNames = Object.keys(mcpServers);

  console.log('\nClaude Code MCP Token Estimate');
  console.log('─'.repeat(60));

  if (serverNames.length === 0) {
    console.log('No MCP servers configured.');
    console.log('─'.repeat(60));
    console.log(' Total MCP schema cost:    ~0 tokens/turn');
    console.log(' Core Claude Code tools:   ~8,000 tokens/turn (always loaded)');
    console.log(' Estimated per-turn base:  ~8,000 tokens');
    console.log('');
    return;
  }

  if (opts.exact) {
    console.log(' Mode: EXACT (spawning MCP servers to measure real schemas)');
    console.log(' This may take 10-30 seconds. Servers that fail to start will fall back to estimates.\n');

    const results = await measureAll(mcpServers);
    let total = 0;
    let fallbacks = 0;

    for (const r of results) {
      if (r.ok) {
        total += r.tokens;
        console.log(
          ` ✓ ${r.name.padEnd(20)} ${r.toolCount.toString().padStart(3)} tools  ${r.bytes.toLocaleString('en-US').padStart(8)} bytes  ~${r.tokens.toLocaleString('en-US').padStart(6)} tokens`
        );
      } else {
        const { total: est } = estimateMcpTokens({ [r.name]: {} });
        total += est;
        fallbacks++;
        console.log(` ✗ ${r.name.padEnd(20)} [fallback ~${est.toLocaleString('en-US')} tokens] — ${r.error}`);
      }
    }

    console.log('─'.repeat(60));
    console.log(` Total MCP schema cost:    ~${total.toLocaleString('en-US')} tokens/turn`);
    console.log(` Core Claude Code tools:   ~8,000 tokens/turn (always loaded)`);
    console.log(` Estimated per-turn base:  ~${(total + 8000).toLocaleString('en-US')} tokens`);
    console.log('');
    console.log(` Token estimate uses ~${CHARS_PER_TOKEN} chars/token (heuristic, not Anthropic's tokenizer).`);
    if (fallbacks > 0) {
      console.log(` ${fallbacks} server(s) failed to start — used static estimates. Check env vars.`);
    }
    console.log('');
    return;
  }

  const { total, breakdown } = estimateMcpTokens(mcpServers);

  breakdown
    .sort((a, b) => b.tokens - a.tokens)
    .forEach(({ name, tokens, known }) => {
      const flag = known ? ' ' : '?';
      console.log(` ${flag} ${name.padEnd(24)} ~${tokens.toLocaleString('en-US')} tokens`);
    });

  console.log('─'.repeat(60));
  console.log(` Total MCP schema cost:    ~${total.toLocaleString('en-US')} tokens/turn`);
  console.log(` Core Claude Code tools:   ~8,000 tokens/turn (always loaded)`);
  console.log(` Estimated per-turn base:  ~${(total + 8000).toLocaleString('en-US')} tokens`);
  console.log('');
  console.log(' Note: "?" indicates an unknown MCP server estimated at 8K tokens.');
  console.log(' Run with --exact to spawn servers and measure real schema sizes.');
  console.log('');
}

module.exports = measure;
