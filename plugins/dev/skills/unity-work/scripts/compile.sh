#!/usr/bin/env bash
# Refresh the open editor, wait for the compile (nudging the unfocused editor), print compile errors or "compile ok".
# A hang here usually means a modal dialog in the editor (e.g. a scene changed on disk while open): see unity-work SKILL.
# usage: compile.sh
cd "$(dirname "$0")"
call() { UNITY_MCP_TIMEOUT=30 bash mcp.sh execute_code "{\"action\":\"execute\",\"code\":\"$1\"}"; }
call 'UnityEditor.AssetDatabase.Refresh(); return 1;' >/dev/null
for i in $(seq 1 60); do
  sleep 3
  r=$(call 'UnityEditor.EditorApplication.QueuePlayerLoopUpdate(); UnityEditorInternal.InternalEditorUtility.RepaintAllViews(); return \"compiling=\" + UnityEditor.EditorApplication.isCompiling + \" playing=\" + UnityEditor.EditorApplication.isPlaying;')
  echo "$r" | grep -q 'compiling=False' && break
done
echo "$r" | grep -q 'compiling=False' || { echo "editor not answering or still compiling after 3 min: $r"; exit 1; }
e=$(bash mcp.sh read_console '{"action":"get","types":["error"],"count":10,"format":"plain"}')
echo "$e" | grep -q 'Retrieved 0 log' && echo "compile ok" || { echo "$e" | cut -c1-3000; exit 1; }
