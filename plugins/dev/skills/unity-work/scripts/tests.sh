#!/usr/bin/env bash
# Run named tests on the open editor, muted, and print only the summary, the failures, and tests slower than 3 s.
# Names are full test method names (Namespace.XxxTests.Method), comma separated: unity-work allows whole
# fixtures and suites only for a release, so anything else needs --release (then names may be empty = all).
# A test that already passed on this work branch is refused: rerun it with --again only when an edit since then
# changes what it asserts. Passes are kept in the git dir of the open editor's project.
# usage: tests.sh [--again] <EditMode|PlayMode> <Name1,Name2,...> | tests.sh --release <EditMode|PlayMode> [names]
cd "$(dirname "$0")"
PY=$(command -v python || command -v python3 || command -v py)
RELEASE=0; [ "$1" = "--release" ] && { RELEASE=1; shift; }
AGAIN=0; [ "$1" = "--again" ] && { AGAIN=1; shift; }
MODE=$1; NAMES=$2
if [ $RELEASE = 0 ]; then
  [ -z "$NAMES" ] && { echo "refused: name the test methods (whole suites need --release)"; exit 2; }
  for n in ${NAMES//,/ }; do
    echo "$n" | grep -Eq '\.[A-Za-z0-9_]*Tests?\.[A-Za-z0-9_]+(\(.*\))?$' || { echo "refused: '$n' is not a test method (...Tests.Method); whole fixtures and namespaces need --release"; exit 2; }
  done
fi
call() { UNITY_MCP_TIMEOUT=30 bash mcp.sh execute_code "{\"action\":\"execute\",\"code\":\"$1\"}"; }
LEDGER=
if [ $RELEASE = 0 ]; then
  ASSETS=$(call 'return \"assets=\" + UnityEngine.Application.dataPath;' | grep -o 'assets=[^"\\]*' | head -1 | cut -d= -f2-)
  BRANCH=$(git -C "$ASSETS" branch --show-current 2>/dev/null)
  case "$BRANCH" in ''|develop|main) ;; *) LEDGER=$(git -C "$ASSETS" rev-parse --absolute-git-dir)/unity-tests-passed ;; esac
fi
if [ -n "$LEDGER" ] && [ $AGAIN = 0 ] && [ -f "$LEDGER" ]; then
  DONE=$(for n in ${NAMES//,/ }; do grep -F "$BRANCH|$MODE|$n|" "$LEDGER" | tail -1; done)
  [ -n "$DONE" ] && { echo "refused: already passed on this branch. Leave these out, or add --again if an edit since then changes what they assert:"; echo "$DONE"; exit 2; }
fi
WAS=$(call 'bool was = UnityEditor.EditorUtility.audioMasterMute; UnityEditor.EditorUtility.audioMasterMute = true; return \"mute=\" + was;' | grep -o 'mute=[A-Za-z]*')
ARGS=$("$PY" -c 'import json,sys; print(json.dumps({"mode":sys.argv[1],"init_timeout":180000,"include_failed_tests":True,"include_details":True,"test_names":[n for n in sys.argv[2].split(",") if n]}))' "$MODE" "$NAMES")
J=$(bash mcp.sh run_tests "$ARGS" | grep -o 'job_id\\":\\"[0-9a-f]*' | head -1 | grep -o '[0-9a-f]*$')
[ -z "$J" ] && { echo "no test job started"; exit 1; }
for i in $(seq 1 400); do
  call 'UnityEditor.EditorApplication.QueuePlayerLoopUpdate(); UnityEditorInternal.InternalEditorUtility.RepaintAllViews(); return 1;' >/dev/null
  r=$(bash mcp.sh get_test_job "{\"job_id\":\"$J\",\"include_failed_tests\":true,\"include_details\":true,\"wait_timeout\":3}")
  echo "$r" | grep -q 'status\\":\\"\(running\|pending\|queued\)' || break
done
[ "$WAS" = "mute=False" ] && call 'UnityEditor.EditorUtility.audioMasterMute = false; return 1;' >/dev/null
echo "$r" | LEDGER="$LEDGER" BRANCH="$BRANCH" MODE="$MODE" NAMES="$NAMES" "$PY" -c "
import json,os,sys,time
d=json.loads(sys.stdin.read(), strict=False); r=json.loads(d['result']['content'][0]['text'], strict=False)['data']
res=r.get('result') or {}
print(r.get('status'), json.dumps(res.get('summary'), ensure_ascii=True))
for t in sorted(res.get('results') or [], key=lambda t: -(t.get('durationSeconds') or 0))[:8]:
    if (t.get('durationSeconds') or 0) >= 3: print('SLOW', round(t['durationSeconds'], 1), t.get('name'))
bad=[t for t in (res.get('failed_tests') or res.get('results') or []) if t.get('state','Failed')!='Passed']
for t in bad: print('FAIL', t.get('full_name') or t.get('name'), '|', ((t.get('message') or '')[:500] + ' @ ' + (t.get('stackTrace') or t.get('stack_trace') or '')[:500]).replace('\r',' ').replace('\n',' ').encode('ascii','backslashreplace').decode())
name=lambda t: t.get('full_name') or t.get('fullName') or t.get('name') or ''
covers=lambda n, t: name(t) == n or name(t).startswith(n + '(')
ok=[t for t in (res.get('results') or []) if t.get('state') == 'Passed']
if os.environ['LEDGER']:
    with open(os.environ['LEDGER'], 'a', encoding='utf-8') as f:
        for n in os.environ['NAMES'].split(','):
            if any(covers(n, t) for t in ok) and not any(covers(n, t) for t in bad): f.write('|'.join([os.environ['BRANCH'], os.environ['MODE'], n, time.strftime('%m-%d %H:%M')]) + '\n')
sys.exit(1 if bad or r.get('status')!='succeeded' else 0)"
