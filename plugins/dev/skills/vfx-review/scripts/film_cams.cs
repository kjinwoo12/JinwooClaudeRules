// Run before go.cs, once the follow camera has settled. Creates FilmCamGame (gameplay pose) and FilmCamClose (same axis, 0.45 of the distance)
// and stores the gameplay offset in EditorPrefs film.offset; film_frame.cs places both cameras at film.focus + offset each frame.
// Pose: the highest-priority CinemachineCamera with a Follow target (its offset from the target, rotation, FOV), else Camera.main and the origin.
var main = UnityEngine.Camera.main;
var offset = main.transform.position;
var rotation = main.transform.rotation;
float fov = main.fieldOfView;
int best = int.MinValue;
foreach (var v in UnityEngine.Object.FindObjectsByType<Unity.Cinemachine.CinemachineCamera>(UnityEngine.FindObjectsSortMode.None)) {
  if (v.Follow == null || v.Priority.Value <= best) continue;
  best = v.Priority.Value; offset = v.transform.position - v.Follow.position; rotation = v.transform.rotation; fov = v.Lens.FieldOfView;
}
var mainData = UnityEngine.Rendering.Universal.CameraExtensions.GetUniversalAdditionalCameraData(main);
foreach (var name in new string[] { "FilmCamGame", "FilmCamClose" }) {
  var old = UnityEngine.GameObject.Find(name); if (old != null) UnityEngine.Object.DestroyImmediate(old);
  var c = new UnityEngine.GameObject(name).AddComponent<UnityEngine.Camera>();
  c.CopyFrom(main); c.enabled = false; c.fieldOfView = fov; c.transform.rotation = rotation;
  var d = UnityEngine.Rendering.Universal.CameraExtensions.GetUniversalAdditionalCameraData(c);
  d.renderPostProcessing = mainData.renderPostProcessing; d.volumeLayerMask = mainData.volumeLayerMask; d.antialiasing = mainData.antialiasing;
}
var ci = System.Globalization.CultureInfo.InvariantCulture;
UnityEditor.EditorPrefs.SetString("film.offset", offset.x.ToString(ci) + "," + offset.y.ToString(ci) + "," + offset.z.ToString(ci));
UnityEditor.EditorPrefs.SetInt("film.n", 0);
return "cams offset " + offset + " rot " + rotation.eulerAngles + " fov " + fov;
