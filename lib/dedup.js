// Tool deduplication: detect overlapping MCP tools that duplicate built-in
// capabilities, and warn users about unnecessary token spend.

const { estimateMcpTokens } = require('./mcp-sizes');

// Known built-in tools in Claude Code / Cursor / Windsurf that MCP servers may duplicate.
const BUILTIN_CAPABILITIES = {
  'claude-code': {
    fileRead: { tools: ['Read', 'ReadFile'], description: 'Read file contents' },
    fileWrite: { tools: ['Write', 'Edit', 'MultiEdit'], description: 'Write/edit files' },
    search: { tools: ['Grep', 'Glob', 'Find'], description: 'Search files by content or name' },
    bash: { tools: ['Bash', 'Terminal'], description: 'Run shell commands' },
    webFetch: { tools: ['WebFetch'], description: 'Fetch URL content' },
    webSearch: { tools: ['WebSearch'], description: 'Web search' },
  },
  cursor: {
    fileRead: { tools: ['read_file'], description: 'Read file contents' },
    fileWrite: { tools: ['edit_file', 'create_file'], description: 'Write/edit files' },
    search: { tools: ['search_files', 'grep_search'], description: 'Search files' },
    bash: { tools: ['run_terminal_command'], description: 'Run shell commands' },
  },
  windsurf: {
    fileRead: { tools: ['read_file'], description: 'Read file contents' },
    fileWrite: { tools: ['write_to_file', 'replace_in_file'], description: 'Write/edit files' },
    search: { tools: ['search_files', 'list_files'], description: 'Search files' },
    bash: { tools: ['execute_command'], description: 'Run shell commands' },
  },
  codex: {
    fileRead: { tools: ['read_file'], description: 'Read file contents' },
    fileWrite: { tools: ['write_file', 'patch_file'], description: 'Write/edit files' },
    bash: { tools: ['shell'], description: 'Run shell commands' },
  },
};

// MCP servers that overlap with built-in capabilities
const MCP_OVERLAPS = {
  filesystem: {
    overlaps: ['fileRead', 'fileWrite', 'search'],
    description: 'filesystem MCP duplicates built-in file read/write/search tools',
  },
  fetch: {
    overlaps: ['webFetch'],
    description: 'fetch MCP overlaps with built-in WebFetch',
    note: 'Built-in WebFetch may have different capabilities. Keep if you need raw HTTP.',
  },
  'brave-search': {
    overlaps: ['webSearch'],
    description: 'brave-search MCP overlaps with built-in WebSearch',
    note: 'MCP version may provide different results than built-in.',
  },
};

/**
 * Detect duplicate tools between MCP servers and the tool's built-in capabilities.
 * @param {string} toolId - The AI tool identifier (claude-code, cursor, etc.)
 * @param {Object} mcpServers - Currently configured MCP servers
 * @returns {Array<{ mcp: string, overlaps: string[], description: string, note?: string, wastedTokens: number }>}
 */
function detectDuplicates(toolId, mcpServers) {
  const builtins = BUILTIN_CAPABILITIES[toolId];
  if (!builtins) return [];

  const duplicates = [];
  const serverNames = Object.keys(mcpServers);

  for (const serverName of serverNames) {
    const key = serverName.toLowerCase();
    const overlap = MCP_OVERLAPS[key];
    if (!overlap) continue;

    // Check if the built-in has the overlapping capabilities
    const activeOverlaps = overlap.overlaps.filter((cap) => builtins[cap]);
    if (activeOverlaps.length === 0) continue;

    const { total } = estimateMcpTokens({ [serverName]: {} });

    duplicates.push({
      mcp: serverName,
      overlaps: activeOverlaps.map((cap) => builtins[cap].description),
      description: overlap.description,
      note: overlap.note,
      wastedTokens: total,
    });
  }

  return duplicates;
}

/**
 * Generate a deduplication report for all detected tools.
 * @param {Array<{ id: string, getMcpServers: Function }>} adapters
 * @returns {{ reports: Array, totalWasted: number }}
 */
function deduplicationReport(adapters) {
  const reports = [];
  let totalWasted = 0;

  for (const adapter of adapters) {
    const mcpServers = adapter.getMcpServers();
    const duplicates = detectDuplicates(adapter.id, mcpServers);

    if (duplicates.length > 0) {
      const wasted = duplicates.reduce((s, d) => s + d.wastedTokens, 0);
      totalWasted += wasted;
      reports.push({
        tool: adapter.displayName,
        toolId: adapter.id,
        duplicates,
        wastedTokens: wasted,
      });
    }
  }

  return { reports, totalWasted };
}

module.exports = { BUILTIN_CAPABILITIES, MCP_OVERLAPS, detectDuplicates, deduplicationReport };
