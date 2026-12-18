#!/usr/bin/env bash
# Call a tool on the open editor's Unity MCP HTTP bridge. Prints the JSON result.
# usage: mcp.sh <tool> '<arguments json>' | mcp.sh --cs <file.cs> | mcp.sh --list
URL=${UNITY_MCP_URL:-http://127.0.0.1:8080/mcp}
H=(-H "Content-Type: application/json" -H "Accept: application/json, text/event-stream")
PY=$(command -v python || command -v python3 || command -v py)
SID=$(curl -s -m 20 -D - -o /dev/null -X POST $URL "${H[@]}" -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"c","version":"1"}}}' | grep -i mcp-session-id | awk '{print $2}' | tr -d '\r')
[ -z "$SID" ] && { echo "no bridge at $URL (editor closed or MCP off)" >&2; exit 2; }
curl -s -o /dev/null -X POST $URL "${H[@]}" -H "mcp-session-id: $SID" -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
if [ "$1" = "--list" ]; then
  BODY='{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
elif [ "$1" = "--cs" ]; then
  BODY=$("$PY" -c 'import json,sys,io; print(json.dumps({"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"execute_code","arguments":{"action":"execute","code":io.open(sys.argv[1],encoding="utf-8").read()}}}))' "$2") || exit 2
else
  BODY=$("$PY" -c 'import json,sys; print(json.dumps({"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":sys.argv[1],"arguments":json.loads(sys.argv[2])}}))' "$1" "${2:-{\}}") || exit 2
fi
curl -s -m ${UNITY_MCP_TIMEOUT:-600} -X POST $URL "${H[@]}" -H "mcp-session-id: $SID" --data-binary "$BODY" | sed -n 's/^data: //p'
