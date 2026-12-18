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
            EditorSceneManager.OpenScene("Assets/Scenes/Brrcade.unity");
            EditorApplication.EnterPlaymode();
        }
    }
}
