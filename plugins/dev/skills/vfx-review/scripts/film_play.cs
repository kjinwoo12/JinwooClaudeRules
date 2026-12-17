// film.sh step 1: leave play mode, open the scene in EditorPrefs film.scene if it is not open (refuses a dirty scene), enter play mode.
if (UnityEditor.EditorApplication.isPlaying) { UnityEditor.EditorApplication.isPlaying = false; return "stopping"; }
var scene = UnityEditor.EditorPrefs.GetString("film.scene");
var active = UnityEngine.SceneManagement.SceneManager.GetActiveScene();
if (active.path != scene) {
  if (active.isDirty) return "refused: unsaved changes in " + active.path;
  UnityEditor.SceneManagement.EditorSceneManager.OpenScene(scene);
}
UnityEditor.EditorApplication.isPlaying = true;
return "playing " + scene;
