// Spawn an MCP server over stdio, complete the handshake, request tools/list,
// and return actual byte/token counts. Falls back gracefully on error.

const { spawn } = require('child_process');

const HANDSHAKE_TIMEOUT_MS = 15000;
const CHARS_PER_TOKEN = 3.5; // rough heuristic for dense JSON schema text

function expandEnv(envObj = {}) {
  const out = { ...process.env };
  for (const [k, v] of Object.entries(envObj)) {
    if (typeof v === 'string') {
      out[k] = v.replace(/\$\{([A-Z0-9_]+)\}/gi, (_, name) => process.env[name] || '');
    } else {
      out[k] = v;
    }
  }
  return out;
}

function measureMcp(name, serverConfig) {
  return new Promise((resolve) => {
    const env = expandEnv(serverConfig.env);
    const cmd = serverConfig.command;
    const args = serverConfig.args || [];

    let proc;
    try {
      proc = spawn(cmd, args, { env, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (err) {
      return resolve({ name, ok: false, error: `spawn failed: ${err.message}` });
    }

    let stdoutBuf = '';
    let stderrBuf = '';
    let finished = false;

    const finish = (result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try {
        proc.kill();
      } catch {}
      resolve(result);
    };

    const timer = setTimeout(() => {
      finish({
        name,
        ok: false,
        error: `handshake timeout after ${HANDSHAKE_TIMEOUT_MS}ms`,
        stderr: stderrBuf.slice(-500),
      });
    }, HANDSHAKE_TIMEOUT_MS);

    proc.on('error', (err) => {
      finish({ name, ok: false, error: err.message });
    });

    proc.on('exit', (code) => {
      if (!finished) {
        finish({
          name,
          ok: false,
          error: `server exited early (code ${code})`,
          stderr: stderrBuf.slice(-500),
        });
      }
    });

    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString();
    });

    proc.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString();
      const lines = stdoutBuf.split('\n');
      stdoutBuf = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        let msg;
        try {
          msg = JSON.parse(line);
        } catch {
          continue;
        }

        if (msg.id === 1 && msg.result) {
          // init response — send initialized notification + tools/list
          proc.stdin.write(
            JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n'
          );
          proc.stdin.write(
            JSON.stringify({
              jsonrpc: '2.0',
              id: 2,
              method: 'tools/list',
              params: {},
            }) + '\n'
          );
        } else if (msg.id === 2) {
          if (msg.error) {
            return finish({
              name,
              ok: false,
              error: `tools/list error: ${msg.error.message || JSON.stringify(msg.error)}`,
            });
          }
          const tools = msg.result?.tools || [];
          const toolsJson = JSON.stringify(tools);
          const bytes = Buffer.byteLength(toolsJson, 'utf8');
          const tokens = Math.ceil(bytes / CHARS_PER_TOKEN);
          return finish({
            name,
            ok: true,
            toolCount: tools.length,
            bytes,
            tokens,
          });
        }
      }
    });

    // Send initialize
    const initMsg = {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'claude-lean', version: '0.1.0' },
      },
    };
    try {
      proc.stdin.write(JSON.stringify(initMsg) + '\n');
    } catch (err) {
      finish({ name, ok: false, error: `stdin write failed: ${err.message}` });
    }
  });
}

async function measureAll(mcpServers = {}) {
  const names = Object.keys(mcpServers);
  const results = [];
  for (const name of names) {
    const r = await measureMcp(name, mcpServers[name]);
    results.push(r);
  }
  return results;
}

module.exports = { measureMcp, measureAll, CHARS_PER_TOKEN };
