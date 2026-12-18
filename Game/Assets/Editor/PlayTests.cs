using System;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Heisenet.Editor
{
    // Batch entry point. A second process is not required for local and XR tours.
    public static class PlayTests
    {
        public static void Run(){
            if(!Application.isBatchMode || string.IsNullOrEmpty(Environment.GetEnvironmentVariable("BRRCADE_TOUR"))
                || string.IsNullOrEmpty(Environment.GetEnvironmentVariable("BRRCADE_INSPECTION")))
                throw new InvalidOperationException("Pick a camera tour and a fresh output directory in batch mode.");
            if(Environment.GetEnvironmentVariable("BRRCADE_TOUR").StartsWith("xr",StringComparison.Ordinal)){
                // Fresh clones have no per-user scene preferences. Create the
                // package's normal settings before entering play, while the
                // editor is still allowed to save them to its Resources folder.
                var types=typeof(UnityEngine.XR.Simulation.SimulationCameraPoseProvider).Assembly;
                var type=types.GetType("UnityEngine.XR.Simulation.XRSimulationPreferences",true);
                var config=Unity.XR.CoreUtils.ScriptableSettingsBase.GetInstanceByType(type);
                var data=new SerializedObject(config);
                var fallback=data.FindProperty("m_FallbackEnvironmentPrefab");
                if(fallback.objectReferenceValue==null){
                    const string path="Packages/com.unity.xr.arfoundation/Assets/Prefabs/DefaultSimulationEnvironment.prefab";
                    fallback.objectReferenceValue=AssetDatabase.LoadAssetAtPath<GameObject>(path);
                    if(!fallback.objectReferenceValue)throw new InvalidOperationException("Missing AR Foundation test environment");
                    data.ApplyModifiedPropertiesWithoutUndo();
                    EditorUtility.SetDirty(config);
                    AssetDatabase.SaveAssets();
                }
            }
            EditorSceneManager.OpenScene("Assets/Scenes/Brrcade.unity");
            EditorApplication.EnterPlaymode();
        }
    }
}
