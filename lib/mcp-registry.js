// Capability-indexed registry of known MCP servers.
// Each entry: how to launch it, what it's good for (caps), approx token cost.
// Token numbers mirror lib/mcp-sizes.js; PRs welcome to refine both together.

const REGISTRY = {
  'github': {
    caps: ['git', 'github', 'pr', 'issue', 'code-host'],
    tokens: 12000,
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-github'],
    envKeys: ['GITHUB_TOKEN'],
    description: 'GitHub repos, PRs, issues, code search',
  },
  'gitlab': {
    caps: ['git', 'gitlab', 'mr', 'issue', 'code-host'],
    tokens: 11000,
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-gitlab'],
    envKeys: ['GITLAB_TOKEN'],
    description: 'GitLab repos, MRs, issues',
  },
  'filesystem': {
    caps: ['fs', 'file', 'read', 'write'],
    tokens: 4000,
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-filesystem'],
    description: 'Local filesystem read/write',
  },
  'fetch': {
    caps: ['web', 'http', 'fetch', 'url'],
    tokens: 2500,
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-fetch'],
    description: 'Fetch any URL as text/markdown',
  },
  'brave-search': {
    caps: ['web', 'search'],
    tokens: 3500,
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-brave-search'],
    envKeys: ['BRAVE_API_KEY'],
    description: 'Brave web search',
  },
  'pdf': {
    caps: ['pdf', 'document', 'extract', 'ocr'],
    tokens: 3000,
    command: 'npx',
    args: ['-y', '@sylphlab/pdf-reader-mcp'],
    description: 'Extract text/structure from PDFs',
  },
  'tex': {
    caps: ['tex', 'latex', 'paper', 'document', 'compile'],
    tokens: 2500,
    command: 'npx',
    args: ['-y', 'mcp-latex'],
    description: 'Compile and inspect LaTeX sources',
  },
  'bib': {
    caps: ['bib', 'bibtex', 'citation', 'paper'],
    tokens: 1500,
    command: 'npx',
    args: ['-y', 'mcp-bibtex'],
    description: 'BibTeX citation lookup and formatting',
  },
  'arxiv': {
    caps: ['arxiv', 'paper', 'search', 'research'],
    tokens: 2000,
    command: 'npx',
    args: ['-y', 'mcp-arxiv'],
    description: 'Search and fetch arXiv papers',
  },
  'postgres': {
    caps: ['db', 'sql', 'postgres'],
    tokens: 6000,
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-postgres'],
    envKeys: ['POSTGRES_URL'],
    description: 'Postgres query + schema inspection',
  },
  'sqlite': {
    caps: ['db', 'sql', 'sqlite'],
    tokens: 5000,
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-sqlite'],
    description: 'SQLite query + schema inspection',
  },
  'slack': {
    caps: ['chat', 'slack', 'team'],
    tokens: 10000,
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-slack'],
    envKeys: ['SLACK_BOT_TOKEN'],
    description: 'Slack channels, messages, users',
  },
  'notion': {
    caps: ['docs', 'notion', 'wiki'],
    tokens: 11000,
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-notion'],
    envKeys: ['NOTION_TOKEN'],
    description: 'Notion pages, databases, blocks',
  },
  'linear': {
    caps: ['issue', 'linear', 'pm'],
    tokens: 8000,
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-linear'],
    envKeys: ['LINEAR_API_KEY'],
    description: 'Linear issues, projects, cycles',
  },
  'puppeteer': {
    caps: ['web', 'browser', 'automation', 'scrape'],
    tokens: 7500,
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-puppeteer'],
    description: 'Headless Chrome automation',
  },
  'memory': {
    caps: ['memory', 'kv'],
    tokens: 2000,
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-memory'],
    description: 'Persistent key/value memory',
  },
};

function searchByCaps(caps) {
  const wanted = caps.map((c) => c.toLowerCase());
  const hits = [];
  for (const [name, entry] of Object.entries(REGISTRY)) {
    const matched = wanted.filter((c) => entry.caps.includes(c));
    if (matched.length > 0) {
      hits.push({ name, ...entry, matched, score: matched.length });
    }
  }
  // best match first, then cheapest
  hits.sort((a, b) => b.score - a.score || a.tokens - b.tokens);
  return hits;
}

function composeProfile(names, { profileName = 'custom', description } = {}) {
  const mcpServers = {};
  let total = 0;
  for (const n of names) {
    const e = REGISTRY[n];
    if (!e) throw new Error(`Unknown MCP: ${n}`);
    mcpServers[n] = { command: e.command, args: e.args };
    if (e.envKeys) {
      mcpServers[n].env = Object.fromEntries(e.envKeys.map((k) => [k, `\${${k}}`]));
    }
    total += e.tokens;
  }
  return {
    name: profileName,
    description: description || `Composed from caps: ${names.join(', ')}`,
    estimatedTokens: total,
    mcpServers,
  };
}

module.exports = { REGISTRY, searchByCaps, composeProfile };
