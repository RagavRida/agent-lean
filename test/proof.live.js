// Proof-of-savings: spawns real MCP servers (no auth required), measures their
// actual schemas, and reports the tokens a user would save by disabling them.
// Writes proof.json for sharing as evidence.
//
// Run: node test/proof.live.js

const fs = require('fs');
const path = require('path');
const { measureMcp } = require('../lib/mcp-measure');

const TARGETS = [
  {
    name: 'everything',
    config: {
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-everything'],
    },
  },
  {
    name: 'memory',
    config: {
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-memory'],
    },
  },
  {
    name: 'sequential-thinking',
    config: {
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-sequential-thinking'],
    },
  },
];

function pad(s, n) {
  return String(s).padEnd(n);
}
function padL(s, n) {
  return String(s).padStart(n);
}

async function main() {
  console.log('claude-lean PROOF: real MCP token measurements');
  console.log('='.repeat(68));
  console.log('Spawning real MCP servers. First run downloads packages via npx.\n');

  const results = [];
  for (const t of TARGETS) {
    process.stdout.write(` measuring ${t.name}... `);
    const r = await measureMcp(t.name, t.config);
    if (r.ok) {
      console.log(`${r.toolCount} tools, ${r.bytes} bytes, ~${r.tokens} tokens`);
    } else {
      console.log(`FAILED: ${r.error}`);
    }
    results.push({ ...t, result: r });
  }

  const ok = results.filter((r) => r.result.ok);
  const totalBytes = ok.reduce((s, r) => s + r.result.bytes, 0);
  const totalTokens = ok.reduce((s, r) => s + r.result.tokens, 0);
  const totalTools = ok.reduce((s, r) => s + r.result.toolCount, 0);

  console.log('\n' + '='.repeat(68));
  console.log(`${pad('MCP', 24)}${padL('Tools', 8)}${padL('Bytes', 12)}${padL('Tokens', 12)}`);
  console.log('-'.repeat(68));
  for (const r of ok) {
    console.log(
      `${pad(r.name, 24)}${padL(r.result.toolCount, 8)}${padL(r.result.bytes.toLocaleString('en-US'), 12)}${padL(r.result.tokens.toLocaleString('en-US'), 12)}`
    );
  }
  console.log('-'.repeat(68));
  console.log(
    `${pad('TOTAL', 24)}${padL(totalTools, 8)}${padL(totalBytes.toLocaleString('en-US'), 12)}${padL(totalTokens.toLocaleString('en-US'), 12)}`
  );
  console.log('='.repeat(68));

  const turns = 20;
  const opusRate = 15;
  const sonnetRate = 3;

  console.log('\nIf a user disables these 3 MCPs via `claude-lean profile use minimal`:');
  console.log(`  Per-turn savings:           ~${totalTokens.toLocaleString('en-US')} input tokens`);
  console.log(`  Over ${turns} turns (no cache):   ~${(totalTokens * turns).toLocaleString('en-US')} tokens`);
  console.log(
    `  At Opus rate ($${opusRate}/M):        ~$${((totalTokens * turns) / 1_000_000 * opusRate).toFixed(2)} per session`
  );
  console.log(
    `  At Sonnet rate ($${sonnetRate}/M):       ~$${((totalTokens * turns) / 1_000_000 * sonnetRate).toFixed(2)} per session`
  );
  console.log(
    `  With prompt cache (90% hit):    ~$${((totalTokens * turns * 0.1) / 1_000_000 * opusRate).toFixed(2)} per Opus session`
  );

  console.log('\nThese are REAL bytes measured from live MCP servers, not estimates.');
  console.log('The JSON saved to proof.json can be shared as reproducible evidence.\n');

  const report = {
    generatedAt: new Date().toISOString(),
    tokenizer: '3.5 chars/token heuristic (not Anthropic tokenizer)',
    measurements: results.map((r) => ({
      name: r.name,
      command: r.config.command,
      args: r.config.args,
      ok: r.result.ok,
      ...(r.result.ok
        ? { toolCount: r.result.toolCount, bytes: r.result.bytes, tokens: r.result.tokens }
        : { error: r.result.error }),
    })),
    totals: {
      tools: totalTools,
      bytes: totalBytes,
      tokens: totalTokens,
    },
  };

  const outPath = path.join(__dirname, '..', 'proof.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
  console.log(`Wrote ${outPath}`);
}

main().catch((err) => {
  console.error('proof script crashed:', err);
  process.exit(1);
});
