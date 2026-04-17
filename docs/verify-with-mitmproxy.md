# Verify with mitmproxy

The `claude-lean measure --exact` and `npm run proof` commands prove MCP servers ship real schema bytes. This guide closes the last gap: **verifying that Claude Code actually sends those bytes to `api.anthropic.com`**.

You'll capture a real Claude Code API request, inspect the `tools` array, and confirm that swapping MCP profiles changes what's sent over the wire.

## What this verifies

- Claude Code reads `~/.claude.json` → spawns MCP servers → includes their `tools/list` output in every API request.
- `claude-lean profile use <name>` directly reduces the `tools` array sent to Anthropic.
- The per-turn token savings reported by `claude-lean` reflect real billed input tokens.

## Security warning

Intercepting HTTPS requires installing a **root CA certificate** on your machine so mitmproxy can decrypt TLS. This grants mitmproxy the ability to impersonate *any* website while its cert is trusted.

- Install the cert only while testing.
- **Uninstall it when done** (instructions at the bottom).
- Never install a proxy CA on a shared or production machine.

## Prerequisites

```bash
brew install mitmproxy   # macOS
# or: pip install mitmproxy
```

## Step 1 — Start mitmproxy in one terminal

```bash
mitmweb --listen-port 8080
```

`mitmweb` opens a browser UI at `http://localhost:8081` showing every captured request. Leave it running.

## Step 2 — Trust the mitmproxy CA cert

On first run, mitmproxy generates a CA at `~/.mitmproxy/mitmproxy-ca-cert.pem`.

**macOS:**
```bash
sudo security add-trusted-cert -d -r trustRoot \
  -k /Library/Keychains/System.keychain \
  ~/.mitmproxy/mitmproxy-ca-cert.pem
```

**Linux (Ubuntu/Debian):**
```bash
sudo cp ~/.mitmproxy/mitmproxy-ca-cert.pem /usr/local/share/ca-certificates/mitmproxy.crt
sudo update-ca-certificates
```

## Step 3 — Point Claude Code at mitmproxy

In the terminal where you'll launch Claude Code:

```bash
export HTTPS_PROXY=http://localhost:8080
export HTTP_PROXY=http://localhost:8080
export NODE_EXTRA_CA_CERTS=~/.mitmproxy/mitmproxy-ca-cert.pem
```

The `NODE_EXTRA_CA_CERTS` line is the key — Node.js (and therefore Claude Code) won't trust the system CA store by default. This makes it trust mitmproxy's cert for this shell session only.

## Step 4 — Capture a baseline request (full profile)

```bash
claude-lean profile use full
# In a new shell with the proxy env vars set:
claude
```

Inside Claude Code, send any short prompt (e.g., "hello"). Stop after the first response.

In `mitmweb`, find the `POST api.anthropic.com/v1/messages` request. Open **Request → Raw → JSON** and find the `tools` array. Count the entries. You should see:

- Core Claude Code tools (Read, Edit, Bash, etc.)
- Every tool from every MCP server in your `full` profile (github, slack, linear, fetch, filesystem)

Export the request body:

```bash
# In mitmweb: File → Save → save flow as "full-capture.mitm"
# Or from the CLI, use mitmproxy's scripting API to extract just the tools array.
```

## Step 5 — Capture a lean request (minimal profile)

```bash
claude-lean profile use minimal
# Restart Claude Code (it reads ~/.claude.json on startup)
claude
```

Send the same prompt. Inspect the new `POST /v1/messages`. The `tools` array should now contain **only core Claude Code tools** — no MCP tools.

## Step 6 — Diff the two captures

```bash
# Extract tools array from each capture (requires jq and mitmproxy CLI knowledge)
mitmdump -nr full-capture.mitm --set console_eventlog_verbosity=error \
  -s <(echo 'def response(flow): import json; print(len(json.loads(flow.request.content)["tools"]))')
```

Simpler: in mitmweb, look at the `Content-Length` header of each request. The difference in bytes is the real wire cost of your MCP choice.

**Expected result:** the `full` capture's body is larger by approximately the token estimate `claude-lean` reported.

## Step 7 — Clean up

**Remove the CA trust (macOS):**
```bash
sudo security delete-certificate -c mitmproxy /Library/Keychains/System.keychain
```

**Remove the CA trust (Linux):**
```bash
sudo rm /usr/local/share/ca-certificates/mitmproxy.crt
sudo update-ca-certificates --fresh
```

**Unset the proxy in your shell:**
```bash
unset HTTPS_PROXY HTTP_PROXY NODE_EXTRA_CA_CERTS
```

## Known limitations

- Claude Code may use HTTP/2 or connection reuse — mitmproxy handles this but the UI can be noisier.
- If Claude Code has prompt caching enabled, the second request may show cache markers but the `tools` array is still in the request body (you can verify the bytes are physically there).
- Some enterprise proxies strip or modify the `NODE_EXTRA_CA_CERTS` env — run outside corporate VPN if mitmproxy shows TLS errors.

## Why this matters

`claude-lean` is only useful if its reported savings translate to real API cost reduction. This verification shows that the bytes you measure locally are the same bytes Anthropic charges you for. If your capture shows anything different, open an issue with the redacted request body.
