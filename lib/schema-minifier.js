// Schema minifier: strip verbose descriptions, examples, and redundant nesting
// from MCP tool schemas to reduce per-turn token cost.
// Does NOT change functionality — only compresses the JSON the model sees.

const { CHARS_PER_TOKEN } = require('./mcp-measure');

/**
 * Minify a single JSON Schema property recursively.
 * Removes: description text beyond a short summary, examples, default values,
 * $schema, $id, and deeply nested metadata.
 */
function minifySchema(schema, depth = 0) {
  if (!schema || typeof schema !== 'object') return schema;
  if (Array.isArray(schema)) return schema.map((s) => minifySchema(s, depth));

  const out = {};

  for (const [key, value] of Object.entries(schema)) {
    // Remove non-essential metadata
    if (['$schema', '$id', '$comment', 'examples', 'default', 'deprecated'].includes(key)) {
      continue;
    }

    // Truncate descriptions to essential info (first sentence or 80 chars)
    if (key === 'description' && typeof value === 'string') {
      out[key] = truncateDescription(value);
      continue;
    }

    // Recurse into nested objects
    if (key === 'properties' && typeof value === 'object') {
      out[key] = {};
      for (const [propName, propSchema] of Object.entries(value)) {
        out[key][propName] = minifySchema(propSchema, depth + 1);
      }
      continue;
    }

    if (key === 'items' && typeof value === 'object') {
      out[key] = minifySchema(value, depth + 1);
      continue;
    }

    if (['allOf', 'anyOf', 'oneOf'].includes(key) && Array.isArray(value)) {
      out[key] = value.map((s) => minifySchema(s, depth + 1));
      continue;
    }

    out[key] = value;
  }

  return out;
}

/**
 * Truncate a description to its first sentence or 80 chars, whichever is shorter.
 */
function truncateDescription(desc) {
  if (!desc) return desc;

  // First sentence: split on ". " and take the first part
  const firstSentence = desc.split(/\.\s/)[0];
  const truncated = firstSentence.length <= 80 ? firstSentence : firstSentence.slice(0, 77) + '...';

  // Add period if the original had one and we kept the full first sentence
  if (firstSentence.length <= 80 && !truncated.endsWith('.') && desc.includes('.')) {
    return truncated + '.';
  }

  return truncated;
}

/**
 * Minify an array of MCP tool definitions (as returned by tools/list).
 * @param {Array} tools - Array of tool objects from MCP tools/list response.
 * @returns {{ tools: Array, originalBytes: number, minifiedBytes: number, savedBytes: number, savedTokens: number }}
 */
function minifyTools(tools) {
  if (!Array.isArray(tools)) return { tools, originalBytes: 0, minifiedBytes: 0, savedBytes: 0, savedTokens: 0 };

  const originalJson = JSON.stringify(tools);
  const originalBytes = Buffer.byteLength(originalJson, 'utf8');

  const minified = tools.map((tool) => {
    const out = { name: tool.name };

    // Keep description but truncate
    if (tool.description) {
      out.description = truncateDescription(tool.description);
    }

    // Minify inputSchema
    if (tool.inputSchema) {
      out.inputSchema = minifySchema(tool.inputSchema);
    }

    return out;
  });

  const minifiedJson = JSON.stringify(minified);
  const minifiedBytes = Buffer.byteLength(minifiedJson, 'utf8');
  const savedBytes = originalBytes - minifiedBytes;
  const savedTokens = Math.ceil(savedBytes / CHARS_PER_TOKEN);

  return {
    tools: minified,
    originalBytes,
    minifiedBytes,
    savedBytes,
    savedTokens,
  };
}

/**
 * Minify MCP tool schemas across multiple servers.
 * @param {Object<string, Array>} serverTools - Map of server name → tools array.
 * @returns {{ servers: Object, totalOriginal: number, totalMinified: number, totalSaved: number, totalSavedTokens: number }}
 */
function minifyAllServers(serverTools) {
  const servers = {};
  let totalOriginal = 0;
  let totalMinified = 0;

  for (const [name, tools] of Object.entries(serverTools)) {
    const result = minifyTools(tools);
    servers[name] = result;
    totalOriginal += result.originalBytes;
    totalMinified += result.minifiedBytes;
  }

  const totalSaved = totalOriginal - totalMinified;
  return {
    servers,
    totalOriginal,
    totalMinified,
    totalSaved,
    totalSavedTokens: Math.ceil(totalSaved / CHARS_PER_TOKEN),
  };
}

module.exports = { minifySchema, minifyTools, minifyAllServers, truncateDescription };
