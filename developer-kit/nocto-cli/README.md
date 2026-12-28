# Nocto CLI

Command-line client for a Nocto API gateway.

## Install

```bash
npm i -g @noctoapi/cli
```

Requires Node.js 18 or newer. The CLI uses native `fetch` and has no runtime dependencies.

## Quickstart

```bash
nocto login
nocto capabilities
nocto balance
nocto run chat-demo --data '{"messages":[{"role":"user","content":"Hello"}]}'
nocto mcp-config
```

`nocto login` stores the API key and base URL in `~/.nocto/config.json`.

## Commands

| Command | Description |
| --- | --- |
| `nocto login` | Save API key and gateway base URL |
| `nocto balance` | Show the current key usage and remaining quota |
| `nocto capabilities` | List enabled public capabilities |
| `nocto capabilities --json` | Print the capability catalog as JSON |
| `nocto run <capability-id> --data '<json>'` | Call a capability by public ID |
| `nocto run <capability-id> --input-file payload.json` | Call a capability with a JSON file |
| `nocto mcp-config` | Print Cursor / Claude Desktop / Codex MCP JSON |

## Environment variables

- `NOCTO_API_KEY` overrides the saved API key
- `NOCTO_BASE_URL` overrides the saved gateway base URL

Send `Authorization: Bearer <key>` through the CLI. Keep keys on the machine that runs the command.
