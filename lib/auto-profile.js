// Auto-profile switcher: analyze prompt intent → recommend leanest MCP profile.
// No LLM call needed — fast keyword matching against capability categories.

const { listProfiles, loadProfile } = require('./config');
const { estimateMcpTokens } = require('./mcp-sizes');

// Capability signals: keywords/patterns that indicate a need for specific MCPs.
// Each key is an MCP server name; value is an array of regex patterns.
const CAPABILITY_SIGNALS = {
  github: [
    /\b(pr|pull\s*request|merge|branch|commit|push|repo|github|issue|fork|clone)\b/i,
    /\b(git\s+log|git\s+diff|git\s+blame|changelog|release)\b/i,
    /\bgit\b/i,
  ],
  gitlab: [
    /\b(gitlab|merge\s*request|mr\b)/i,
  ],
  fetch: [
    /\b(url|http|https|fetch|download|web\s*page|website|scrape|crawl)\b/i,
    /\b(api\s+endpoint|rest\s+api|curl)\b/i,
  ],
  'brave-search': [
    /\b(search|google|find\s+(online|on\s+the\s+web)|look\s+up|research)\b/i,
    /\b(what\s+is|how\s+to|latest|recent|news)\b/i,
  ],
  filesystem: [
    /\b(file\s*system|directory|folder|ls\b|mkdir|rm\b|cp\b|mv\b|find\s+files)\b/i,
  ],
  postgres: [
    /\b(postgres|postgresql|pg_|sql\s+query|database|db\s+schema|migration)\b/i,
  ],
  sqlite: [
    /\b(sqlite|\.db\b|database\s+file)\b/i,
  ],
  slack: [
    /\b(slack|channel|dm|message\s+team)\b/i,
  ],
  linear: [
    /\b(linear|ticket|sprint|cycle|backlog|roadmap|project\s+management)\b/i,
  ],
  notion: [
    /\b(notion|wiki|knowledge\s+base|docs\s+page)\b/i,
  ],
  puppeteer: [
    /\b(browser|puppeteer|headless|screenshot|e2e|selenium|playwright)\b/i,
  ],
  memory: [
    /\b(remember|recall|store.*key|persistent\s+memory)\b/i,
  ],
  pdf: [
    /\b(pdf|document\s+extract|ocr)\b/i,
  ],
  tex: [
    /\b(latex|tex\b|overleaf|paper\s+compile|typeset)\b/i,
  ],
  bib: [
    /\b(bibtex|citation|bibliography|references)\b/i,
  ],
  arxiv: [
    /\b(arxiv|paper|preprint|academic|research\s+paper)\b/i,
  ],
};

// Task patterns that definitively need NO MCPs at all (pure code editing).
const ZERO_MCP_PATTERNS = [
  /\b(fix|refactor|rename|format|lint|clean\s*up|indent|typo|bug|error|crash)\b/i,
  /\b(css|style|color|font|margin|padding|border|gradient|animation|layout)\b/i,
  /\b(add\s+(a\s+)?function|write\s+(a\s+)?test|implement|create\s+(a\s+)?component)\b/i,
  /\b(update|change|modify|edit|replace|remove|delete)\s+(the\s+)?\w+\s+(in|from|at)\b/i,
  /\b(explain|understand|read|review|what\s+does)\b/i,
];

/**
 * Analyze a prompt and return which MCP servers it likely needs.
 * @param {string} prompt - The user's task description / first prompt.
 * @returns {{ needed: string[], confidence: Map<string, number> }}
 */
function detectNeededMcps(prompt) {
  const needed = [];
  const confidence = new Map();

  for (const [mcpName, patterns] of Object.entries(CAPABILITY_SIGNALS)) {
    let score = 0;
    for (const re of patterns) {
      if (re.test(prompt)) score++;
    }
    if (score > 0) {
      needed.push(mcpName);
      confidence.set(mcpName, Math.min(score / patterns.length, 1.0));
    }
  }

  return { needed, confidence };
}

/**
 * Check if the prompt looks like pure code editing (no MCPs needed).
 * @param {string} prompt
 * @returns {boolean}
 */
function isPureCodeTask(prompt) {
  const matchCount = ZERO_MCP_PATTERNS.filter((re) => re.test(prompt)).length;
  // If 2+ zero-MCP patterns match and no capability signals match → pure code.
  const { needed } = detectNeededMcps(prompt);
  return matchCount >= 2 && needed.length === 0;
}

/**
 * Find the best-fit profile for a prompt.
 * Tries existing profiles first; if none match well, returns a dynamic recommendation.
 * @param {string} prompt
 * @returns {{ profile: string, mcpServers: object, tokens: number, reason: string, savings: number|null }}
 */
function recommendProfile(prompt) {
  if (isPureCodeTask(prompt)) {
    const p = loadProfile('minimal');
    return {
      profile: 'minimal',
      mcpServers: p.mcpServers,
      tokens: 0,
      reason: 'Pure code task detected — no MCP servers needed.',
      savings: null,
    };
  }

  const { needed, confidence } = detectNeededMcps(prompt);

  // Score each existing profile by how well it covers the needed MCPs
  // without loading unnecessary ones (penalty for extra MCPs).
  const profiles = listProfiles();
  let bestProfile = null;
  let bestScore = -Infinity;
  let bestData = null;

  for (const name of profiles) {
    const data = loadProfile(name);
    const profileMcps = Object.keys(data.mcpServers || {});

    // Coverage: how many needed MCPs does this profile include?
    const covered = needed.filter((n) => profileMcps.includes(n)).length;
    const coverage = needed.length === 0 ? 1 : covered / needed.length;

    // Waste: how many MCPs in the profile are NOT needed?
    const extra = profileMcps.filter((m) => !needed.includes(m)).length;
    const waste = profileMcps.length === 0 ? 0 : extra / Math.max(profileMcps.length, 1);

    // Score = coverage - waste penalty
    const score = coverage - waste * 0.5;

    if (score > bestScore) {
      bestScore = score;
      bestProfile = name;
      bestData = data;
    }
  }

  const { total } = estimateMcpTokens(bestData.mcpServers || {});
  const fullProfile = loadProfile('full');
  const { total: fullTotal } = estimateMcpTokens(fullProfile.mcpServers || {});

  return {
    profile: bestProfile,
    mcpServers: bestData.mcpServers,
    tokens: total,
    reason: `Detected capabilities needed: ${needed.length > 0 ? needed.join(', ') : 'none'}`,
    savings: fullTotal - total,
    neededMcps: needed,
    confidences: Object.fromEntries(confidence),
  };
}

module.exports = {
  CAPABILITY_SIGNALS,
  ZERO_MCP_PATTERNS,
  detectNeededMcps,
  isPureCodeTask,
  recommendProfile,
};
