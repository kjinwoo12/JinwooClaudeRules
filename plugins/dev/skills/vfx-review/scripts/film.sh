#!/bin/bash
# Usage: bash film.sh <scene path> <out dir> <frames> <go.cs>
# Films an effect on a stepped clock, muted: restarts play mode in the scene, steps 10 frames so scripts initialize, takes the follow camera pose (film_cams.cs),
# runs go.cs, which places the subject, starts the action, and sets EditorPrefs film.focus to "x,y,z" (where the follow target would be),
# then writes <out dir>/FilmCamGame_NN.png and FilmCamClose_NN.png for <frames> frames (about 0.02 s each).
# Frame 00 is the first frame after go.cs. Feed the out dir's parent to strips.py.
D=$(cd "$(dirname "$0")" && pwd); R="bash $D/run_cs.sh"; T="$(dirname "$2")/.film-tmp-$$"; mkdir -p "$T"  # next to the output, never system temp (AppData; user 12/7)
out=$(cd "$(dirname "$2")" && pwd -W)/$(basename "$2"); rm -rf "$out"
printf 'UnityEditor.EditorPrefs.SetString("film.scene", "%s");\nUnityEditor.EditorPrefs.SetString("film.dir", "%s");\nreturn "ok";\n' "$1" "$out" > $T/prefs.cs
printf 'UnityEditor.EditorApplication.QueuePlayerLoopUpdate();\nUnityEditorInternal.InternalEditorUtility.RepaintAllViews();\nreturn "playing=" + UnityEngine.Application.isPlaying + " compiling=" + UnityEditor.EditorApplication.isCompiling;\n' > $T/nudge.cs
$R $T/prefs.cs
if [[ $($R $T/nudge.cs) == *playing=True* ]]; then  # film_play.cs toggles: call it to stop only when already playing
  $R $D/film_play.cs
  for i in $(seq 1 20); do s=$($R $T/nudge.cs); [[ $s == *playing=False* ]] && break; sleep 1; done
fi
$R $D/film_play.cs
for i in $(seq 1 40); do s=$($R $T/nudge.cs); [[ $s == *playing=True* ]] && break; sleep 1; done
[[ $s == *playing=True* ]] || { echo "play mode did not start: $s" >&2; $R $D/film_unmute.cs; rm -rf $T; exit 1; }
a=(); for i in $(seq 1 10); do a+=($D/film_step.cs); done; $R "${a[@]}" | tail -1
$R $D/film_cams.cs "$4"
a=(); for i in $(seq 1 $3); do a+=($D/film_frame.cs); done; $R "${a[@]}" | tail -1
$R $D/film_unmute.cs
rm -rf $T
