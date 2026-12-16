using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;
using UnityEngine.SceneManagement;

// Temporary editor tool copied into Assets/ClaudeTemp by bake.sh: FBX -> humanoid .anim bake, then capture + measurements.
public static class S2cTool
{
    private const string Dir = "Assets/ClaudeTemp/Kimodo";
    private const string TposePath = Dir + "/_tpose.fbx";
    private const string FistPath = "Assets/Gil/Art/Character/Protagonist/Animations/jab.fbx";
    private const string PrefabPath = "Assets/Gil/Prefabs/Character/PlayerM/player_m_v3_lit_3D.prefab";
    private static readonly string OutRoot = System.Environment.GetEnvironmentVariable("ANIM_WORK").Replace('\\', '/') + "/unity/";

    private static readonly Dictionary<string, string> Map = new Dictionary<string, string>
    {
        {"Hips","Hips"},{"Spine","Spine1"},{"Chest","Spine2"},{"UpperChest","Chest"},{"Neck","Neck1"},{"Head","Head"},
        {"LeftShoulder","LeftShoulder"},{"LeftUpperArm","LeftArm"},{"LeftLowerArm","LeftForeArm"},{"LeftHand","LeftHand"},
        {"RightShoulder","RightShoulder"},{"RightUpperArm","RightArm"},{"RightLowerArm","RightForeArm"},{"RightHand","RightHand"},
        {"LeftUpperLeg","LeftLeg"},{"LeftLowerLeg","LeftShin"},{"LeftFoot","LeftFoot"},{"LeftToes","LeftToeBase"},
        {"RightUpperLeg","RightLeg"},{"RightLowerLeg","RightShin"},{"RightFoot","RightFoot"},{"RightToes","RightToeBase"},
    };

    public static void Run()
    {
        try { Bake(); Capture(); Debug.Log("S2C_DONE"); }
        catch (System.Exception e) { Debug.LogError("S2C_FAIL " + e); EditorApplication.Exit(3); }
    }

    private static void Bake()
    {
        AssetDatabase.Refresh();
        var tpose = (ModelImporter)AssetImporter.GetAtPath(TposePath);
        HumanDescription hd = tpose.humanDescription;
        hd.human = Map.Select(kv => new HumanBone
        {
            humanName = HumanTrait.BoneName.First(n => n.Replace(" ", "") == kv.Key),
            boneName = kv.Value,
            limit = new HumanLimit { useDefaultValues = true },
        }).ToArray();
        hd.skeleton = new SkeletonBone[0];
        tpose.animationType = ModelImporterAnimationType.Human;
        tpose.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
        tpose.humanDescription = hd;
        tpose.importAnimation = false;
        tpose.SaveAndReimport();
        var avatar = AssetDatabase.LoadAssetAtPath<Avatar>(TposePath);

        AnimationClip fist = AssetDatabase.LoadAllAssetsAtPath(FistPath).OfType<AnimationClip>().Single(c => !c.name.StartsWith("__preview"));
        EditorCurveBinding[] fingers = AnimationUtility.GetCurveBindings(fist).Where(b => b.propertyName.Contains("Hand.")).ToArray();

        foreach (string path in Directory.GetFiles(Dir, "*.fbx").Select(p => p.Replace('\\', '/')).Where(p => p != TposePath))
        {
            var imp = (ModelImporter)AssetImporter.GetAtPath(path);
            imp.animationType = ModelImporterAnimationType.Human;
            imp.avatarSetup = ModelImporterAvatarSetup.CopyFromOther;
            imp.sourceAvatar = avatar;
            imp.motionNodeName = "";
            imp.animationCompression = ModelImporterAnimationCompression.Off;
            imp.clipAnimations = new ModelImporterClipAnimation[0];
            imp.SaveAndReimport();
            imp = (ModelImporter)AssetImporter.GetAtPath(path);
            ModelImporterClipAnimation[] clips = imp.defaultClipAnimations;
            foreach (ModelImporterClipAnimation c in clips)
            {
                c.loopTime = false;
                c.lockRootRotation = true; c.keepOriginalOrientation = true;
                c.lockRootHeightY = true; c.keepOriginalPositionY = true;
                c.lockRootPositionXZ = false; c.keepOriginalPositionXZ = false;
            }
            imp.clipAnimations = clips;
            imp.SaveAndReimport();

            AnimationClip src = AssetDatabase.LoadAllAssetsAtPath(path).OfType<AnimationClip>().Single(c => !c.name.StartsWith("__preview"));
            var baked = new AnimationClip { frameRate = 30f };
            foreach (EditorCurveBinding b in AnimationUtility.GetCurveBindings(src))
            {
                if (!b.propertyName.Contains("Hand."))
                {
                    AnimationUtility.SetEditorCurve(baked, b, AnimationUtility.GetEditorCurve(src, b));
                }
            }
            foreach (EditorCurveBinding b in fingers)
            {
                float v = AnimationUtility.GetEditorCurve(fist, b).Evaluate(0f);
                AnimationUtility.SetEditorCurve(baked, b, AnimationCurve.Constant(0f, src.length, v));
            }
            AnimationClipSettings s = AnimationUtility.GetAnimationClipSettings(src);
            s.startTime = 0f;
            s.stopTime = src.length;
            s.loopTime = false; s.loopBlend = false;
            s.loopBlendOrientation = true; s.keepOriginalOrientation = true;
            s.loopBlendPositionY = true; s.keepOriginalPositionY = true;
            s.loopBlendPositionXZ = false; s.keepOriginalPositionXZ = false;
            s.heightFromFeet = false; s.mirror = false;
            AnimationUtility.SetAnimationClipSettings(baked, s);
            string outPath = Path.ChangeExtension(path, ".anim");
            AssetDatabase.DeleteAsset(outPath);
            AssetDatabase.CreateAsset(baked, outPath);
            Debug.Log($"BAKED {outPath} {src.length:F4}s fps={src.frameRate} curves={AnimationUtility.GetCurveBindings(baked).Length}");
        }
        AssetDatabase.SaveAssets();
    }

    private static void Capture()
    {
        const int W = 440, H = 520;
        Scene scene = EditorSceneManager.NewPreviewScene();
        try
        {
            var lightGo = new GameObject("Light"); SceneManager.MoveGameObjectToScene(lightGo, scene);
            var light = lightGo.AddComponent<Light>(); light.type = LightType.Directional; light.intensity = 1.3f;
            lightGo.transform.rotation = Quaternion.Euler(45f, -30f, 0f);
            GameObject floor = GameObject.CreatePrimitive(PrimitiveType.Plane); SceneManager.MoveGameObjectToScene(floor, scene);
            floor.transform.localScale = new Vector3(2f, 1f, 2f);
            var floorMat = new Material(Shader.Find("Universal Render Pipeline/Lit")) { color = new Color(0.55f, 0.55f, 0.58f) };
            floor.GetComponent<Renderer>().sharedMaterial = floorMat;
            for (int i = -4; i <= 4; i++)
            {
                for (int axis = 0; axis < 2; axis++)
                {
                    GameObject line = GameObject.CreatePrimitive(PrimitiveType.Cube); SceneManager.MoveGameObjectToScene(line, scene);
                    line.transform.position = axis == 0 ? new Vector3(0f, 0.002f, i) : new Vector3(i, 0.002f, 0f);
                    line.transform.localScale = axis == 0 ? new Vector3(8f, 0.004f, 0.015f) : new Vector3(0.015f, 0.004f, 8f);
                    line.GetComponent<Renderer>().sharedMaterial = new Material(floorMat) { color = i == 0 ? new Color(0.9f, 0.3f, 0.2f) : new Color(0.35f, 0.35f, 0.38f) };
                }
            }
            // head-height markers 1 m and 2 m on a pole behind the character (side view reference)
            var camGo = new GameObject("Cam"); SceneManager.MoveGameObjectToScene(camGo, scene);
            var cam = camGo.AddComponent<Camera>(); cam.scene = scene;
            cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = new Color(0.82f, 0.84f, 0.88f);
            var rt = new RenderTexture(W, H, 24); cam.targetTexture = rt;
            var tex = new Texture2D(W, H, TextureFormat.RGB24, false);
            var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(PrefabPath);
            HumanBodyBones[] bonesToLog =
            {
                HumanBodyBones.Hips, HumanBodyBones.Head, HumanBodyBones.LeftFoot, HumanBodyBones.LeftToes, HumanBodyBones.RightFoot, HumanBodyBones.RightToes,
                HumanBodyBones.LeftHand, HumanBodyBones.RightHand, HumanBodyBones.LeftLowerLeg, HumanBodyBones.RightLowerLeg, HumanBodyBones.LeftUpperLeg, HumanBodyBones.RightUpperLeg,
                HumanBodyBones.Neck, HumanBodyBones.LeftUpperArm, HumanBodyBones.LeftLowerArm, HumanBodyBones.RightUpperArm, HumanBodyBones.RightLowerArm,
            };
            HumanBodyBones[] upperArms = { HumanBodyBones.LeftUpperArm, HumanBodyBones.RightUpperArm };
            HumanBodyBones[] lowerArms = { HumanBodyBones.LeftLowerArm, HumanBodyBones.RightLowerArm };
            string only = System.Environment.GetEnvironmentVariable("S2C_ONLY");
            bool render = System.Environment.GetEnvironmentVariable("S2C_NORENDER") != "1";
            foreach (string clipPath in Directory.GetFiles(Dir, "*.anim").Select(p => p.Replace('\\', '/')))
            {
                string name = Path.GetFileNameWithoutExtension(clipPath);
                if (!string.IsNullOrEmpty(only) && !only.Split(',').Contains(name)) continue;
                var clip = AssetDatabase.LoadAssetAtPath<AnimationClip>(clipPath);
                var go = (GameObject)PrefabUtility.InstantiatePrefab(prefab, scene);
                go.transform.position = Vector3.zero; go.transform.rotation = Quaternion.identity;
                SkinnedMeshRenderer[] smrs = go.GetComponentsInChildren<SkinnedMeshRenderer>();
                var baked = new List<GameObject>(); var bakedMeshes = new List<Mesh>();
                foreach (SkinnedMeshRenderer smr in smrs)
                {
                    var b = new GameObject("bake"); SceneManager.MoveGameObjectToScene(b, scene);
                    var m = new Mesh(); b.AddComponent<MeshFilter>().sharedMesh = m;
                    b.AddComponent<MeshRenderer>().sharedMaterials = smr.sharedMaterials;
                    smr.enabled = false; baked.Add(b); bakedMeshes.Add(m);
                }
                Animator anim = go.GetComponentInChildren<Animator>();
                anim.runtimeAnimatorController = null; anim.applyRootMotion = true; anim.cullingMode = AnimatorCullingMode.AlwaysAnimate;
                PlayableGraph graph = PlayableGraph.Create("cap");
                graph.SetTimeUpdateMode(DirectorUpdateMode.Manual);
                AnimationPlayableOutput output = AnimationPlayableOutput.Create(graph, "out", anim);
                output.SetSourcePlayable(AnimationClipPlayable.Create(graph, clip));
                graph.Play();
                string dir = OutRoot + name + "/"; Directory.CreateDirectory(dir);
                int samples = Mathf.RoundToInt(clip.length * 60f) + 1;   // 60 Hz: even index = a 30 fps frame
                var sb = new StringBuilder(); var feet = new StringBuilder();
                var prev = new Quaternion[2];
                graph.Evaluate(0f);
                for (int s = 0; s < samples; s++)
                {
                    if (s > 0) graph.Evaluate(1f / 60f);
                    float minY = float.MaxValue, minL = 9f, minR = 9f, minO = 9f;
                    Vector3 lfp = anim.GetBoneTransform(HumanBodyBones.LeftFoot).position, rfp = anim.GetBoneTransform(HumanBodyBones.RightFoot).position;
                    for (int k = 0; k < smrs.Length; k++)
                    {
                        smrs[k].BakeMesh(bakedMeshes[k], true);
                        baked[k].transform.SetPositionAndRotation(smrs[k].transform.position, smrs[k].transform.rotation);
                        Matrix4x4 toWorld = Matrix4x4.TRS(smrs[k].transform.position, smrs[k].transform.rotation, Vector3.one);
                        foreach (Vector3 v in bakedMeshes[k].vertices)
                        {
                            Vector3 w = toWorld.MultiplyPoint3x4(v);
                            minY = Mathf.Min(minY, w.y);
                            float dl = (w - lfp).sqrMagnitude, dr = (w - rfp).sqrMagnitude;
                            if (dl < 0.09f && dl <= dr) minL = Mathf.Min(minL, w.y);
                            else if (dr < 0.09f) minR = Mathf.Min(minR, w.y);
                            else minO = Mathf.Min(minO, w.y);
                        }
                    }
                    feet.Append(s).Append(' ').Append(minL.ToString("F4")).Append(' ').Append(minR.ToString("F4")).Append(' ').Append(minO.ToString("F4")).AppendLine();
                    float twist = 0f;
                    if (s % 2 == 0)
                    {
                        for (int i = 0; i < 2; i++)
                        {
                            Transform upper = anim.GetBoneTransform(upperArms[i]);
                            Vector3 axis = anim.GetBoneTransform(lowerArms[i]).localPosition.normalized;
                            if (s > 0) { float tw = TwistAngle(prev[i], upper.localRotation, axis); twist = Mathf.Max(twist, tw); if (tw > 30f) Debug.Log($"TWIST {name} f{s / 2} arm{i} {tw:F0}"); }
                            prev[i] = upper.localRotation;
                        }
                    }
                    Vector3 rp = anim.transform.position;
                    sb.Append(s).Append(' ').Append(minY.ToString("F4")).Append(' ').Append(twist.ToString("F1")).Append(' ')
                      .Append(rp.x.ToString("F4")).Append(',').Append(rp.y.ToString("F4")).Append(',').Append(rp.z.ToString("F4"));
                    foreach (HumanBodyBones hb in bonesToLog)
                    {
                        Vector3 p = anim.GetBoneTransform(hb).position;
                        sb.Append(' ').Append(p.x.ToString("F4")).Append(',').Append(p.y.ToString("F4")).Append(',').Append(p.z.ToString("F4"));
                    }
                    sb.AppendLine();
                    if (render)
                    {
                        for (int view = 0; view < 2; view++)
                        {
                            if (view == 0)
                            {   // side view from the character's right
                                cam.fieldOfView = 28f;
                                camGo.transform.position = new Vector3(6.6f, 1.5f, 0.25f);
                                camGo.transform.LookAt(new Vector3(0f, 1.5f, 0.25f));
                            }
                            else
                            {   // the game's 3/4 top-down view (BossHall_Gameplay camera offset, scaled)
                                cam.fieldOfView = 30f;
                                Vector3 target = new Vector3(0f, 1.3f, 0.1f);
                                camGo.transform.position = target + new Vector3(-8f, 18.75f, -24.73f) * 0.235f;
                                camGo.transform.LookAt(target);
                            }
                            cam.Render();
                            RenderTexture.active = rt; tex.ReadPixels(new Rect(0, 0, W, H), 0, 0); tex.Apply(); RenderTexture.active = null;
                            File.WriteAllBytes(dir + (view == 0 ? "side_" : "game_") + s.ToString("D3") + ".png", tex.EncodeToPNG());
                        }
                    }
                }
                File.WriteAllText(dir + "measure.txt", sb.ToString()); File.WriteAllText(dir + "feet.txt", feet.ToString());
                Debug.Log($"CAPTURED {name} len={clip.length:F4} samples={samples} end={anim.transform.position:F3}");
                graph.Destroy();
                Object.DestroyImmediate(go);
                foreach (GameObject b in baked) Object.DestroyImmediate(b);
                foreach (Mesh m in bakedMeshes) Object.DestroyImmediate(m);
            }
            Object.DestroyImmediate(tex); rt.Release();
        }
        finally
        {
            EditorSceneManager.ClosePreviewScene(scene);
        }
    }

    // Does a cross-fade between the clip's end (RootQ = -q after the 360 spin) and its start (+q) stay put?
    public static void BlendTest()
    {
        string name = System.Environment.GetEnvironmentVariable("S2C_ONLY");
        var clip = AssetDatabase.LoadAssetAtPath<AnimationClip>(Dir + "/" + name + ".anim");
        Scene scene = EditorSceneManager.NewPreviewScene();
        var go = (GameObject)PrefabUtility.InstantiatePrefab(AssetDatabase.LoadAssetAtPath<GameObject>(PrefabPath), scene);
        Animator anim = go.GetComponentInChildren<Animator>();
        anim.runtimeAnimatorController = null; anim.applyRootMotion = false; anim.cullingMode = AnimatorCullingMode.AlwaysAnimate;
        PlayableGraph graph = PlayableGraph.Create("blend");
        graph.SetTimeUpdateMode(DirectorUpdateMode.Manual);
        AnimationPlayableOutput output = AnimationPlayableOutput.Create(graph, "out", anim);
        AnimationMixerPlayable mixer = AnimationMixerPlayable.Create(graph, 2);
        AnimationClipPlayable a = AnimationClipPlayable.Create(graph, clip), b = AnimationClipPlayable.Create(graph, clip);
        a.SetTime(clip.length); a.SetSpeed(0); b.SetTime(0); b.SetSpeed(0);
        graph.Connect(a, 0, mixer, 0); graph.Connect(b, 0, mixer, 1);
        output.SetSourcePlayable(mixer);
        graph.Play();
        var sb = new StringBuilder();
        foreach (float w in new[] { 0f, 0.25f, 0.5f, 0.75f, 1f })
        {
            mixer.SetInputWeight(0, 1f - w); mixer.SetInputWeight(1, w);
            graph.Evaluate(0f);
            Transform hips = anim.GetBoneTransform(HumanBodyBones.Hips), head = anim.GetBoneTransform(HumanBodyBones.Head), hand = anim.GetBoneTransform(HumanBodyBones.RightHand);
            sb.Append($"w={w:F2} hipsFwd={hips.forward:F3} hipsPos={hips.position:F3} head={head.position:F3} rhand={hand.position:F3} | ");
        }
        Debug.Log("BLENDTEST " + sb);
        graph.Destroy(); EditorSceneManager.ClosePreviewScene(scene);
    }

    private static float TwistAngle(Quaternion from, Quaternion to, Vector3 boneAxis)
    {
        Quaternion delta = Quaternion.Inverse(from) * to;
        Vector3 along = Vector3.Project(new Vector3(delta.x, delta.y, delta.z), boneAxis);
        var twist = new Quaternion(along.x, along.y, along.z, delta.w);
        float length = Mathf.Sqrt(Quaternion.Dot(twist, twist));
        return length > 0f ? 2f * Mathf.Acos(Mathf.Min(1f, Mathf.Abs(twist.w) / length)) * Mathf.Rad2Deg : 0f;
    }
}
