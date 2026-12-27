# Nocto API Skill

Use this skill when the user wants to call a Nocto capability, inspect remaining balance, list public capabilities, or connect an agent to the remote MCP endpoint.

## Credentials

- `NOCTO_API_KEY`: Nocto API key. Send it as `Authorization: Bearer $NOCTO_API_KEY`.
- `NOCTO_BASE_URL`: Gateway origin, for example `https://yourdomain.com`.

Never print the full API key in logs or chat.

## Discover capabilities

Prefer the public catalog:

```bash
curl -sS "$NOCTO_BASE_URL/api/capabilities"
```

OpenAI-compatible listing is also available:

```bash
curl -sS "$NOCTO_BASE_URL/v1/models" \
  -H "Authorization: Bearer $NOCTO_API_KEY"
```

Use the capability **public ID** as `model`. Do not invent upstream provider names.

## Invoke a capability

1. Read the capability `endpoint_path` and `http_method` from `/api/capabilities`.
2. Send JSON with `model` set to the public ID.
3. Check the remaining balance before expensive calls.

```bash
curl -sS "$NOCTO_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NOCTO_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"PUBLIC_ID","messages":[{"role":"user","content":"Hello"}]}'
```

CLI equivalent:

```bash
nocto capabilities --json
nocto run PUBLIC_ID --data '{"messages":[{"role":"user","content":"Hello"}]}'
nocto balance
```

## Remote MCP

Endpoint: `$NOCTO_BASE_URL/mcp`

```json
{
  "mcpServers": {
    "nocto": {
      "url": "https://yourdomain.com/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_API_KEY"
      }
    }
  }
}
```

MCP tools:

- `nocto_list_capabilities`
- `nocto_get_balance`
- one tool per enabled capability public ID

Every capability tool call goes through the gateway relay and billing pipeline.

## Errors

- `401`: missing or invalid API key
- `403`: key, IP, or account is not allowed
- `404`: unknown capability public ID
- `429`: rate limited; retry with backoff
- insufficient quota: top up or redeem a code, then retry
