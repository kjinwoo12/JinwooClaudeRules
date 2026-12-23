using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.TestTools.TestRunner.Api;
using UnityEngine;
using Debug = UnityEngine.Debug;
using Object = UnityEngine.Object;

namespace Gil.TmpEditorDesk
{
    /// <summary>An editor that takes one job after another (method, EditMode, PlayMode) from a folder, and closes itself as soon as the command that gives it work has ended. Only awake when started by unity.ps1.</summary>
    [InitializeOnLoad]
    internal static class EditorDesk
    {
        [Serializable] private sealed class Job { public string id, mode, arg, results; public int ownerPid, workPid; public string[] env; }
        [Serializable] private sealed class State { public int pid; public string phase, id; public int ownerPid; }

        private static readonly string Desk = Environment.GetEnvironmentVariable("GIL_EDITOR_DESK");
        private static TestRunnerApi api;
        private static double next;
        private static string Phase { get => SessionState.GetString("desk.phase", "idle"); set => SessionState.SetString("desk.phase", value); }
        private static Job Current { get => JsonUtility.FromJson<Job>(SessionState.GetString("desk.job", "{}")); set => SessionState.SetString("desk.job", JsonUtility.ToJson(value)); }

        static EditorDesk()
        {
            if (string.IsNullOrEmpty(Desk)) return;
            EditorUtility.audioMasterMute = true;
            // helpers for importing take 1.4 GB each: none may stay while nothing is imported
            EditorUserSettings.desiredImportWorkerCount = 1;
            EditorUserSettings.standbyImportWorkerCount = 0;
            EditorUserSettings.idleImportWorkerShutdownDelayMilliseconds = 1000;
            api = ScriptableObject.CreateInstance<TestRunnerApi>();
            api.RegisterCallbacks(new Ears());
            EditorApplication.update += Tick;
        }

        private static void Tick()
        {
            if (EditorApplication.timeSinceStartup < next) return;
            next = EditorApplication.timeSinceStartup + 0.1;
            switch (Phase)
            {
                case "idle": Idle(); break;
                case "compiling": if (!EditorApplication.isCompiling && !EditorApplication.isUpdating) Work(); break;
                case "leaving": if (!EditorApplication.isPlayingOrWillChangePlaymode) Finish(SessionState.GetInt("desk.code", 1)); break;
            }
        }

        private static void Idle()
        {
            string file = Path.Combine(Desk, "job.json");
            if (!File.Exists(file)) { Tell("idle"); LeaveWhenNotNeeded(); return; }
            Job job = JsonUtility.FromJson<Job>(File.ReadAllText(file));
            File.Delete(file);
            Current = job; SessionState.SetInt("desk.work", job.workPid); Phase = "compiling"; Tell("busy");
            foreach (string pair in job.env ?? Array.Empty<string>()) { int cut = pair.IndexOf('='); if (cut > 0) Environment.SetEnvironmentVariable(pair.Substring(0, cut), pair.Substring(cut + 1)); }
            Forget();
            AssetDatabase.Refresh();
        }

        // a new editor knows only what is on disk: so must this one
        private static void Forget()
        {
            Time.captureDeltaTime = 0f; Time.timeScale = 1f; ShaderUtil.allowAsyncCompilation = true;
            EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            Object[] unsaved = Resources.FindObjectsOfTypeAll<Object>().Where(o => o != null && EditorUtility.IsPersistent(o) && EditorUtility.IsDirty(o) && AssetDatabase.GetAssetPath(o).StartsWith("Assets/")).ToArray();
            string[] paths = unsaved.Select(AssetDatabase.GetAssetPath).Distinct().ToArray();
            foreach (Object o in unsaved) EditorUtility.ClearDirty(o);
            EditorUtility.UnloadUnusedAssetsImmediate(true);
            foreach (string path in paths) if (File.Exists(path)) AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceUpdate);
            if (paths.Length > 0) Debug.Log("[Desk] unsaved changes dropped: " + string.Join(", ", paths.Take(8)) + " (" + paths.Length + ")");
        }

        private static void Work()
        {
            Job job = Current;
            // an editor that has once failed to compile can hang in its next reload: the next job gets a new one
            if (EditorUtility.scriptCompilationFailed) { Finish(1); EditorApplication.Exit(0); return; }
            if (job.mode == "method") { Finish(Call(job.arg)); return; }
            Phase = "testing";
            var filter = new Filter { testMode = job.mode == "play" ? TestMode.PlayMode : TestMode.EditMode, groupNames = job.arg.Split(';') };
            api.Execute(new ExecutionSettings(filter));
        }

        private static int Call(string name)
        {
            int dot = name.LastIndexOf('.');
            Type type = AppDomain.CurrentDomain.GetAssemblies().Select(a => a.GetType(name.Substring(0, dot))).FirstOrDefault(t => t != null);
            MethodInfo method = type?.GetMethod(name.Substring(dot + 1), BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic);
            if (method == null) { Debug.LogError("[Desk] no method " + name); return 1; }
            try { method.Invoke(null, null); return 0; }
            catch (Exception e) { Debug.LogException(e is TargetInvocationException && e.InnerException != null ? e.InnerException : e); return 1; }
        }

        private static void Finish(int code)
        {
            string id = Current.id;
            Phase = "idle"; Tell("idle");
            string file = Path.Combine(Desk, "done-" + id); File.WriteAllText(file + ".part", code.ToString()); File.Move(file + ".part", file);
        }

        private static void Tell(string phase)
        {
            string text = JsonUtility.ToJson(new State { pid = Process.GetCurrentProcess().Id, phase = phase, id = Current.id, ownerPid = Current.ownerPid });
            string file = Path.Combine(Desk, "state.json");
            if (SessionState.GetString("desk.told", "") == phase + Current.id && File.Exists(file)) return;
            try { File.WriteAllText(file, text); SessionState.SetString("desk.told", phase + Current.id); } catch (IOException) { }
        }


        // the command that asked is still running: its next job comes right away. It has ended: nobody has work for this editor
        private static void LeaveWhenNotNeeded()
        {
            int work = SessionState.GetInt("desk.work", 0);
            if (work != 0 && Lives(work)) return;
            Debug.Log("[Desk] closes: the work that used it is done"); EditorApplication.Exit(0);
        }

        private static bool Lives(int pid) { try { using Process p = Process.GetProcessById(pid); return !p.HasExited; } catch (ArgumentException) { return false; } }

        private sealed class Ears : IErrorCallbacks
        {
            public void RunStarted(ITestAdaptor tests) { }
            public void TestStarted(ITestAdaptor test) { }
            public void TestFinished(ITestResultAdaptor result) { }
            public void RunFinished(ITestResultAdaptor result)
            {
                if (Phase != "testing") return;
                TestRunnerApi.SaveResultToFile(result, Current.results);
                End(result.FailCount > 0 ? 2 : 0);
            }
            public void OnError(string message) { Debug.LogError("[Desk] " + message); if (Phase == "testing") End(1); }
            private static void End(int code) { SessionState.SetInt("desk.code", code); Phase = "leaving"; }
        }
    }
}
