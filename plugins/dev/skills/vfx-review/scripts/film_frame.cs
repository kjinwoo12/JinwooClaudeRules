// Place both film cameras at film.focus + film.offset (close: 0.45 of it), render them to <film.dir>/<Cam>_<NN>.png (1600x1000), then advance one frame.
string dir = UnityEditor.EditorPrefs.GetString("film.dir");
int n = UnityEditor.EditorPrefs.GetInt("film.n");
var ci = System.Globalization.CultureInfo.InvariantCulture;
var f = UnityEditor.EditorPrefs.GetString("film.focus").Split(',');
var o = UnityEditor.EditorPrefs.GetString("film.offset").Split(',');
var focus = new UnityEngine.Vector3(float.Parse(f[0], ci), float.Parse(f[1], ci), float.Parse(f[2], ci));
var offset = new UnityEngine.Vector3(float.Parse(o[0], ci), float.Parse(o[1], ci), float.Parse(o[2], ci));
System.IO.Directory.CreateDirectory(dir);
var names = new string[] { "FilmCamGame", "FilmCamClose" };
var scale = new float[] { 1f, 0.45f };
for (int i = 0; i < 2; i++) {
  var c = UnityEngine.GameObject.Find(names[i]).GetComponent<UnityEngine.Camera>();
  c.transform.position = focus + offset * scale[i];
  var rt = UnityEngine.RenderTexture.GetTemporary(1600, 1000, 24, UnityEngine.RenderTextureFormat.ARGB32);
  c.targetTexture = rt; c.Render(); c.targetTexture = null;
  var prev = UnityEngine.RenderTexture.active; UnityEngine.RenderTexture.active = rt;
  var tex = new UnityEngine.Texture2D(1600, 1000, UnityEngine.TextureFormat.RGB24, false);
  tex.ReadPixels(new UnityEngine.Rect(0, 0, 1600, 1000), 0, 0); tex.Apply();
  UnityEngine.RenderTexture.active = prev; UnityEngine.RenderTexture.ReleaseTemporary(rt);
  System.IO.File.WriteAllBytes(System.IO.Path.Combine(dir, names[i] + "_" + n.ToString("00") + ".png"), UnityEngine.ImageConversion.EncodeToPNG(tex));
  UnityEngine.Object.DestroyImmediate(tex);
}
UnityEditor.EditorPrefs.SetInt("film.n", n + 1);
UnityEditor.EditorApplication.Step();
return "frame " + n + " t=" + UnityEngine.Time.time.ToString("0.00");
