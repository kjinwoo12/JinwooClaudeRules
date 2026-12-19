// film.sh last step: leave play mode, then put the editor sound back if film_play.cs muted it.
UnityEditor.EditorApplication.isPlaying = false;
if (UnityEditor.EditorPrefs.GetBool("film.unmute")) { UnityEditor.EditorUtility.audioMasterMute = false; UnityEditor.EditorPrefs.DeleteKey("film.unmute"); }
return "unmuted";
