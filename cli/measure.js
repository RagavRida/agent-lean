const path = require('path');
const { estimateMcpTokens } = require('../lib/mcp-sizes');
const { measureAll, CHARS_PER_TOKEN } = require('../lib/mcp-measure');
const { measureMemory } = require('../lib/memory-measure');
const adapters = require('../lib/adapters');

function reportMemory() {
  const result = measureMemory(process.cwd());
  console.log('\nMemory Token Footprint');
  console.log('─'.repeat(68));
  if (result.files.length === 0) {
    console.log('No CLAUDE.md or user memory files found in current project.');
    console.log('');
    return;
  }
  for (const f of result.files) {
    const rel = f.path.replace(process.env.HOME || '~', '~');
    const label = `[${f.label}]`.padEnd(24);
    console.log(
      ` ${label} ${rel.padEnd(34).slice(-34)}  ${f.bytes.toLocaleString('en-US').padStart(7)} B  ~${f.tokens.toLocaleString('en-US').padStart(5)} tok`
    );
  }
  console.log('─'.repeat(68));
  console.log(
    ` TOTAL memory footprint: ${result.totalBytes.toLocaleString('en-US')} bytes  ~${result.totalTokens.toLocaleString('en-US')} tokens/turn`
  );
  if (result.hasCodebaseMemory) {
    console.log('');
    console.log(' Detected: codebase-memory (github.com/RagavRida/codebase-memory)');
  }
  console.log('');
}

async function measureAdapter(adapter, opts = {}) {
  const mcpServers = adapter.getMcpServers();
  const names = Object.keys(mcpServers);
  console.log(`\n[${adapter.displayName}]  config: ${adapter.configPath.replace(process.env.HOME || '~', '~')}`);
  if (names.length === 0) {
    console.log('  No MCP servers configured.\n');
    return 0;
  }

  if (opts.exact) {
    const results = await measureAll(mcpServers);
    let total = 0;
    for (const r of results) {
      if (r.ok) {
        total += r.tokens;
        console.log(
          `  ✓ ${r.name.padEnd(20)} ${String(r.toolCount).padStart(3)} tools  ${r.bytes.toLocaleString('en-US').padStart(8)} B  ~${r.tokens.toLocaleString('en-US').padStart(6)} tok`
        );
      } else {
        const { total: est } = estimateMcpTokens({ [r.name]: {} });
        total += est;
        console.log(`  ✗ ${r.name.padEnd(20)} fallback ~${est.toLocaleString('en-US')} tok — ${r.error}`);
      }
    }
    console.log(`  Total: ~${total.toLocaleString('en-US')} tokens/turn\n`);
    return total;
  }

  const { total, breakdown } = estimateMcpTokens(mcpServers);
  breakdown
    .sort((a, b) => b.tokens - a.tokens)
    .forEach(({ name, tokens, known }) => {
      const flag = known ? ' ' : '?';
      console.log(`  ${flag} ${name.padEnd(24)} ~${tokens.toLocaleString('en-US')} tok`);
    });
  console.log(`  Total: ~${total.toLocaleString('en-US')} tokens/turn (static estimate)\n`);
  return total;
}

async function measure(opts = {}) {
  if (opts.memory) return reportMemory();

  const detected = adapters.detectInstalled();

  if (detected.length === 0) {
    console.log('\nNo supported AI tools detected.');
    console.log('agent-lean currently supports: Claude Code, Cursor, Windsurf, Codex.\n');
    return;
  }

  console.log('\nagent-lean — MCP Token Estimate');
  console.log('='.repeat(68));
  if (opts.exact) {
    console.log('Mode: EXACT (spawning MCPs for real schema sizes; may take 10-30s per tool)');
  } else {
    console.log('Mode: ESTIMATE (run with --exact for real per-server sizes)');
  }

  let grandTotal = 0;
  for (const a of detected) {
    grandTotal += await measureAdapter(a, opts);
  }

  console.log('='.repeat(68));
  console.log(` Total across ${detected.length} tool(s): ~${grandTotal.toLocaleString('en-US')} tokens/turn`);
  console.log(` Token estimate uses ~${CHARS_PER_TOKEN} chars/token (heuristic).`);
  console.log('');
}

module.exports = measure;
