# usage: loop.sh <fix script .py> <source npz> <tag>   three passes of: fix -> bake.sh -> feedback (centre of mass, floor) ; final name <tag>_p2
# The fix script takes: <source npz> <out stem> [--fb <feedback npz>] and writes <out stem>.npz and .bvh (see example_axe_landing.py).
set -e
T="$(cd "$(dirname "$0")" && (pwd -W 2>/dev/null || pwd))"; S="$ANIM_WORK"; PY=/f/git/kimodo/.venv/Scripts/python.exe
mkdir -p "$S/fixed"; cd /f/git/kimodo
fb=""; prev=none
for p in 0 1 2; do
  $PY "$1" "$2" "$S/fixed/$3_p$p" $fb 2>&1 | grep -v -i warn
  bash "$T/bake.sh" $3_p$p | grep -E "S2C_FAIL|TWIST|error|Exception" || true
  $PY "$T/feedback.py" $3_p$p $prev "$S/fixed/$3_fb$p.npz"
  prev="$S/fixed/$3_fb$p.npz"; fb="--fb $prev"
  $PY "$T/usheet.py" $3_p$p -v > "$S/m_$3_p$p.txt"; head -8 "$S/m_$3_p$p.txt" | cut -c1-260
done
