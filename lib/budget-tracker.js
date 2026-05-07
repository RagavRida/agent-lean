// Session budget tracker: track cumulative token spend on tool schemas
// across a session and display running totals / cost estimates.

const path = require('path');
const fs = require('fs');
const os = require('os');

const BUDGET_DIR = path.join(os.homedir(), '.agent-lean-sessions');
const CHARS_PER_TOKEN = 3.5;

// Pricing per 1M tokens (input side)
const PRICING = {
  'opus':    { input: 15, output: 75, cached: 1.5 },
  'sonnet':  { input: 3, output: 15, cached: 0.3 },
  'haiku':   { input: 0.25, output: 1.25, cached: 0.025 },
  'gpt-4o':  { input: 2.5, output: 10, cached: 1.25 },
  'gpt-4.1': { input: 2, output: 8, cached: 0.5 },
  'default': { input: 15, output: 75, cached: 1.5 },
};

function getSessionPath(sessionId) {
  return path.join(BUDGET_DIR, `${sessionId}.json`);
}

function createSession(opts = {}) {
  const id = opts.id || `session-${Date.now()}`;
  const session = {
    id,
    createdAt: new Date().toISOString(),
    model: opts.model || 'opus',
    turns: [],
    totalSchemaTokens: 0,
    totalPromptTokens: 0,
    totalOutputTokens: 0,
  };

  fs.mkdirSync(BUDGET_DIR, { recursive: true });
  fs.writeFileSync(getSessionPath(id), JSON.stringify(session, null, 2) + '\n');
  return session;
}

function loadSession(id) {
  const p = getSessionPath(id);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function listSessions() {
  if (!fs.existsSync(BUDGET_DIR)) return [];
  return fs
    .readdirSync(BUDGET_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const data = JSON.parse(fs.readFileSync(path.join(BUDGET_DIR, f), 'utf8'));
      return {
        id: data.id,
        createdAt: data.createdAt,
        turns: data.turns.length,
        totalSchemaTokens: data.totalSchemaTokens,
        model: data.model,
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function recordTurn(sessionId, turnData) {
  const session = loadSession(sessionId);
  if (!session) throw new Error(`Session not found: ${sessionId}`);

  const turn = {
    turn: session.turns.length + 1,
    timestamp: new Date().toISOString(),
    schemaTokens: turnData.schemaTokens || 0,
    memoryTokens: turnData.memoryTokens || 0,
    promptTokens: turnData.promptTokens || 0,
    cachedPercent: turnData.cachedPercent || 0,
    mcpServersActive: turnData.mcpServersActive || [],
  };

  session.turns.push(turn);
  session.totalSchemaTokens += turn.schemaTokens;
  session.totalPromptTokens += turn.promptTokens;

  fs.writeFileSync(getSessionPath(sessionId), JSON.stringify(session, null, 2) + '\n');
  return session;
}

/**
 * Calculate cost for a session.
 * @param {object} session
 * @param {number} cacheHitRate - 0.0 to 1.0, how much of schema tokens are cached
 * @returns {{ schemasCostUsd: number, schemasIfMinimalUsd: number, wasteCostUsd: number }}
 */
function calculateCost(session, cacheHitRate = 0.0) {
  const pricing = PRICING[session.model] || PRICING.default;
  const schemaTokens = session.totalSchemaTokens;

  // Effective cost accounting for cache
  const uncachedTokens = schemaTokens * (1 - cacheHitRate);
  const cachedTokens = schemaTokens * cacheHitRate;

  const schemasCostUsd =
    (uncachedTokens / 1_000_000) * pricing.input +
    (cachedTokens / 1_000_000) * pricing.cached;

  // What would it cost with minimal profile (0 MCP tokens)?
  const schemasIfMinimalUsd = 0;

  return {
    schemasCostUsd,
    schemasIfMinimalUsd,
    wasteCostUsd: schemasCostUsd - schemasIfMinimalUsd,
    turns: session.turns.length,
    totalSchemaTokens: schemaTokens,
    model: session.model,
  };
}

/**
 * Generate a summary report for a session.
 */
function sessionReport(sessionId, cacheHitRate = 0.0) {
  const session = loadSession(sessionId);
  if (!session) return null;

  const cost = calculateCost(session, cacheHitRate);
  const turnsCount = session.turns.length;

  const lines = [];
  lines.push('');
  lines.push(`Session Budget Report: ${sessionId}`);
  lines.push('─'.repeat(60));
  lines.push(`  Model:                ${session.model}`);
  lines.push(`  Turns:                ${turnsCount}`);
  lines.push(`  Schema tokens (total): ${session.totalSchemaTokens.toLocaleString('en-US')}`);
  lines.push(`  Schema tokens/turn:    ~${turnsCount > 0 ? Math.round(session.totalSchemaTokens / turnsCount).toLocaleString('en-US') : 0}`);
  lines.push('─'.repeat(60));
  lines.push(`  Schema cost (no cache): $${cost.schemasCostUsd.toFixed(4)}`);

  if (cacheHitRate > 0) {
    const cachedCost = calculateCost(session, cacheHitRate);
    lines.push(`  Schema cost (${Math.round(cacheHitRate * 100)}% cache): $${cachedCost.schemasCostUsd.toFixed(4)}`);
  }

  lines.push(`  If using minimal profile: $0.0000`);
  lines.push(`  Potential savings:     $${cost.wasteCostUsd.toFixed(4)}`);
  lines.push('');

  // Per-turn breakdown (last 5)
  if (turnsCount > 0) {
    lines.push('  Recent turns:');
    const recent = session.turns.slice(-5);
    for (const t of recent) {
      const mcps = t.mcpServersActive.length > 0 ? t.mcpServersActive.join(',') : 'none';
      lines.push(`    Turn ${String(t.turn).padStart(3)}: ${t.schemaTokens.toLocaleString('en-US').padStart(7)} schema tok  [${mcps}]`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

module.exports = {
  PRICING,
  createSession,
  loadSession,
  listSessions,
  recordTurn,
  calculateCost,
  sessionReport,
};
