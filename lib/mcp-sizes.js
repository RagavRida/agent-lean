// Empirical tool-schema sizes for common MCP servers, in tokens.
// Numbers are approximate, gathered from sampling real schemas.
// PRs welcome to refine these numbers.

const MCP_SIZES = {
  github: 12000,
  'brave-search': 3500,
  fetch: 2500,
  filesystem: 4000,
  slack: 10000,
  linear: 8000,
  gitlab: 11000,
  postgres: 6000,
  puppeteer: 7500,
  'google-maps': 4500,
  memory: 2000,
  sqlite: 5000,
  stripe: 9000,
  notion: 11000,
  sentry: 5500,
};

const DEFAULT_UNKNOWN_MCP_SIZE = 8000;

function estimateMcpTokens(mcpServers = {}) {
  let total = 0;
  const breakdown = [];
  for (const name of Object.keys(mcpServers)) {
    const key = name.toLowerCase();
    const size = MCP_SIZES[key] ?? DEFAULT_UNKNOWN_MCP_SIZE;
    total += size;
    breakdown.push({ name, tokens: size, known: key in MCP_SIZES });
  }
  return { total, breakdown };
}

module.exports = { MCP_SIZES, DEFAULT_UNKNOWN_MCP_SIZE, estimateMcpTokens };
