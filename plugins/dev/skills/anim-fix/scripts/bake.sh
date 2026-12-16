# usage: bake.sh <name> [<name> ...]   names are stems of $ANIM_WORK/fixed/*.bvh
# BVH -> FBX (Blender) -> humanoid .anim on the game character (hidden Unity) -> side and game-view captures + measurements.
# env: ANIM_WORK = work folder (F:/... form), ANIM_UNITY = Unity project folder (a spare worktree, F:/... form), ANIM_GITCONFIG optional.
# out: $ANIM_WORK/anim/<name>.anim, $ANIM_WORK/unity/<name>/{side,game}_NNN.png (60 Hz), measure.txt, feet.txt
set -e
T="$(cd "$(dirname "$0")" && (pwd -W 2>/dev/null || pwd))"; S="$ANIM_WORK"; W="$ANIM_UNITY"; B=/f/blender-5.2.1-windows-x64/blender.exe
rm -rf "$S/bvh_in" "$S/fbx_out"; mkdir -p "$S/bvh_in" "$S/fbx_out" "$S/anim" "$W/Assets/ClaudeTemp/Kimodo" "$W/Assets/ClaudeTemp/Editor"
for n in "$@"; do cp "$S/fixed/$n.bvh" "$S/bvh_in/"; done
$B -b --python "$T/bvh2fbx.py" -- "$S/bvh_in" "$S/fbx_out" 2>&1 | grep -c WROTE
rm -f "$W"/Assets/ClaudeTemp/Kimodo/*
cp "$S"/fbx_out/*.fbx "$T/_tpose.fbx" "$W/Assets/ClaudeTemp/Kimodo/"
cp "$T/S2cTool.cs" "$W/Assets/ClaudeTemp/Editor/S2cTool.cs"
export S2C_ONLY=$(echo "$@" | tr ' ' ',')
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$T/unity.ps1"
grep -E "BAKED|CAPTURED|S2C_|TWIST|error CS|Exception" "$S/unity.log" | sort -u | head -20
for n in "$@"; do cp "$W/Assets/ClaudeTemp/Kimodo/$n.anim" "$S/anim/$n.anim"; done
rm -rf "$W/Assets/ClaudeTemp" "$W/Assets/ClaudeTemp.meta"
