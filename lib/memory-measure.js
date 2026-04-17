// Measure the per-turn token cost of CLAUDE.md + its @-imports + user-level memory.
// Special-cases codebase-memory (github.com/RagavRida/codebase-memory) rules files.

const fs = require('fs');
const path = require('path');
const os = require('os');

const CHARS_PER_TOKEN = 3.5; // same heuristic as mcp-measure
const IMPORT_RE = /@([^\s`)]+\.md)\b/g;

function safeRead(p) {
  try {
    return fs.readFileSync(p, 'utf8');
  } catch {
    return null;
  }
}

function tokensFor(content) {
  const bytes = Buffer.byteLength(content, 'utf8');
  return { bytes, tokens: Math.ceil(bytes / CHARS_PER_TOKEN) };
}

function resolveImport(importPath, fromFile) {
  if (importPath.startsWith('~/')) return path.join(os.homedir(), importPath.slice(2));
  if (importPath.startsWith('/')) return importPath;
  return path.resolve(path.dirname(fromFile), importPath);
}

function walk(filePath, visited, files, label) {
  if (visited.has(filePath)) return;
  visited.add(filePath);
  const content = safeRead(filePath);
  if (content == null) return;
  const { bytes, tokens } = tokensFor(content);
  files.push({ path: filePath, label, bytes, tokens });

  let match;
  const re = new RegExp(IMPORT_RE.source, 'g');
  while ((match = re.exec(content)) !== null) {
    const target = resolveImport(match[1], filePath);
    walk(target, visited, files, 'imported');
  }
}

function detectCodebaseMemory(projectClaudeMd) {
  const content = safeRead(projectClaudeMd) || '';
  const signals = [
    /codebase-memory/i.test(content),
    /Memory files \(read these, not source files\)/.test(content),
    /\.claude\/rules\//.test(content),
  ];
  return signals.filter(Boolean).length >= 2;
}

function measureMemory(projectDir = process.cwd()) {
  const files = [];
  const visited = new Set();

  const projectClaudeMd = path.join(projectDir, 'CLAUDE.md');
  walk(projectClaudeMd, visited, files, 'project CLAUDE.md');

  const userClaudeMd = path.join(os.homedir(), '.claude', 'CLAUDE.md');
  walk(userClaudeMd, visited, files, 'user CLAUDE.md');

  // User-level auto-memory (MEMORY.md index, always loaded)
  const projSlug = projectDir.replace(/\//g, '-');
  const userMemoryIndex = path.join(
    os.homedir(),
    '.claude',
    'projects',
    projSlug,
    'memory',
    'MEMORY.md'
  );
  walk(userMemoryIndex, visited, files, 'user MEMORY.md index');

  const totalBytes = files.reduce((s, f) => s + f.bytes, 0);
  const totalTokens = files.reduce((s, f) => s + f.tokens, 0);

  return {
    projectDir,
    files,
    totalBytes,
    totalTokens,
    hasCodebaseMemory: detectCodebaseMemory(projectClaudeMd),
  };
}

module.exports = { measureMemory, CHARS_PER_TOKEN };
