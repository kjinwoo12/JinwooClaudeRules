// Pause and advance one 0.02 s frame (works while the editor is unfocused).
UnityEditor.EditorApplication.isPaused = true;
UnityEngine.Time.captureDeltaTime = 0.02f;
UnityEditor.EditorApplication.Step();
return "t=" + UnityEngine.Time.time.ToString("0.00") + " playing=" + UnityEditor.EditorApplication.isPlaying;
