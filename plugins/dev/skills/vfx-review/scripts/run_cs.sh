#!/bin/bash
# Usage: bash run_cs.sh a.cs [b.cs ...]  — runs each C# file through Unity MCP execute_code over HTTP (127.0.0.1:8080) in order, one session, prints each result.
URL=${UNITY_MCP_URL:-http://127.0.0.1:8080/mcp}
H=(-H "Content-Type: application/json" -H "Accept: application/json, text/event-stream")
SID=$(curl -s -D - "${H[@]}" -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"cli","version":"1"}}}' "$URL" | grep -i '^mcp-session-id' | awk '{print $2}' | tr -d '\r')
curl -s "${H[@]}" -H "mcp-session-id: $SID" -d '{"jsonrpc":"2.0","method":"notifications/initialized"}' "$URL" > /dev/null
n=2
for f in "$@"; do
  CODE=$(python -I -c 'import json,sys; print(json.dumps(open(sys.argv[1],encoding="utf-8").read()))' "$f")
  BODY="{\"jsonrpc\":\"2.0\",\"id\":$n,\"method\":\"tools/call\",\"params\":{\"name\":\"execute_code\",\"arguments\":{\"action\":\"execute\",\"code\":$CODE}}}"
  echo "$(basename "$f"): $(curl -s "${H[@]}" -H "mcp-session-id: $SID" -d "$BODY" "$URL" | grep -o '\\"result\\":\\"[^\\]*\|\\"errors\\":\[[^]]*\|\\"message\\":\\"Blocked[^\\]*' | head -1)"
  n=$((n+1))
done
