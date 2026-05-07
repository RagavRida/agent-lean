// CLI command: agent-lean budget [session|list|report]
// Track and report per-session token spend on tool schemas.

const {
  createSession,
  loadSession,
  listSessions,
  recordTurn,
  sessionReport,
  PRICING,
} = require('../lib/budget-tracker');
const { estimateMcpTokens } = require('../lib/mcp-sizes');
const adapters = require('../lib/adapters');

function parseFlag(args, flag) {
  const i = args.indexOf(flag);
  if (i === -1) return undefined;
  return args[i + 1];
}

function budgetStart(args) {
  const model = parseFlag(args, '--model') || 'opus';
  const session = createSession({ model });
  console.log(`\nStarted session: ${session.id}`);
  console.log(`  Model: ${model}`);
  console.log(`  Pricing: $${PRICING[model]?.input || PRICING.default.input}/M input tokens`);
  console.log(`\nRecord turns with: agent-lean budget tick ${session.id}`);
  console.log('View report with:  agent-lean budget report ' + session.id + '\n');
}

function budgetTick(sessionId) {
  if (!sessionId) {
    console.error('Usage: agent-lean budget tick <session-id>');
    process.exit(1);
  }

  const detected = adapters.detectInstalled();
  if (detected.length === 0) {
    console.error('No AI tools detected.');
    process.exit(1);
  }

  let totalSchema = 0;
  const mcpNames = [];

  for (const a of detected) {
    const servers = a.getMcpServers();
    const { total } = estimateMcpTokens(servers);
    totalSchema += total;
    mcpNames.push(...Object.keys(servers));
  }

  const session = recordTurn(sessionId, {
    schemaTokens: totalSchema,
    mcpServersActive: [...new Set(mcpNames)],
  });

  const turnNum = session.turns.length;
  console.log(
    `  Turn ${turnNum}: +${totalSchema.toLocaleString('en-US')} schema tokens  (cumulative: ${session.totalSchemaTokens.toLocaleString('en-US')})`
  );
}

function budgetReport(sessionId, args) {
  if (!sessionId) {
    console.error('Usage: agent-lean budget report <session-id> [--cache <0-100>]');
    process.exit(1);
  }

  const cacheStr = parseFlag(args, '--cache');
  const cacheHitRate = cacheStr ? parseInt(cacheStr, 10) / 100 : 0;

  const report = sessionReport(sessionId, cacheHitRate);
  if (!report) {
    console.error(`Session not found: ${sessionId}`);
    process.exit(1);
  }
  console.log(report);
}

function budgetList() {
  const sessions = listSessions();
  if (sessions.length === 0) {
    console.log('\nNo sessions tracked yet.');
    console.log('Start one with: agent-lean budget start [--model opus|sonnet|haiku]\n');
    return;
  }

  console.log('\nTracked sessions:');
  console.log('─'.repeat(72));
  for (const s of sessions) {
    const date = s.createdAt.slice(0, 16).replace('T', ' ');
    console.log(
      `  ${s.id.padEnd(28)} ${date}  ${String(s.turns).padStart(3)} turns  ~${s.totalSchemaTokens.toLocaleString('en-US').padStart(8)} schema tok  [${s.model}]`
    );
  }
  console.log('');
}

function budget(action, ...args) {
  switch (action) {
    case 'start':
      return budgetStart(args);
    case 'tick':
      return budgetTick(args[0]);
    case 'report':
      return budgetReport(args[0], args);
    case 'list':
      return budgetList();
    default:
      console.log(`
Usage: agent-lean budget <start|tick|report|list>

  start [--model opus|sonnet|haiku|gpt-4o]   Start tracking a new session
  tick <session-id>                           Record a turn (snapshots current MCP config)
  report <session-id> [--cache 0-100]         Show cost report for a session
  list                                        List all tracked sessions
`);
  }
}

module.exports = budget;
