using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEditor.XR.ARCore;
using UnityEditor.XR.Management;
using UnityEditor.XR.Management.Metadata;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;
using UnityEngine.XR.Management;

namespace Heisenet.Editor
{
    public static class BuildGame
    {
        const string Main = "Assets/Scenes/Brrcade.unity";
        const string AndroidId = "in.heisenet.brrcade";

        [MenuItem("Brrcade/Prepare project")]
        public static void Configure()
        {
            Directory.CreateDirectory("Assets/Scenes");
            Directory.CreateDirectory("Assets/XR");
            AssetDatabase.Refresh();
            if (!File.Exists(Main))
            {
                Scene scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
                if (!EditorSceneManager.SaveScene(scene,Main)) throw new IOException("Scene creation failed");
            }
            EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(Main,true)};
            PlayerSettings.companyName="Heisenet";
            PlayerSettings.productName="Brrcade";
            PlayerSettings.bundleVersion="1.3.0";
            PlayerSettings.Android.bundleVersionCode=7;
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android,AndroidId);
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Standalone,AndroidId);
            PlayerSettings.SplashScreen.show=false;
            PlayerSettings.defaultInterfaceOrientation=UIOrientation.AutoRotation;
            PlayerSettings.allowedAutorotateToPortrait=false;
            PlayerSettings.allowedAutorotateToPortraitUpsideDown=false;
            PlayerSettings.allowedAutorotateToLandscapeLeft=true;
            PlayerSettings.allowedAutorotateToLandscapeRight=true;
            PlayerSettings.fullScreenMode=FullScreenMode.FullScreenWindow;
            PlayerSettings.defaultScreenWidth=1600;
            PlayerSettings.defaultScreenHeight=900;
            PlayerSettings.runInBackground=true;
            PlayerSettings.Android.startInFullscreen=true;
            PlayerSettings.Android.renderOutsideSafeArea=true;
            PlayerSettings.Android.minSdkVersion=AndroidSdkVersions.AndroidApiLevel24;
            PlayerSettings.Android.targetSdkVersion=AndroidSdkVersions.AndroidApiLevelAuto;
            PlayerSettings.Android.forceInternetPermission=true;
            PlayerSettings.Android.forceSDCardPermission=false;
            PlayerSettings.Android.useCustomKeystore=false;
            PlayerSettings.Android.targetArchitectures=AndroidArchitecture.ARM64|AndroidArchitecture.ARMv7;
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android,ScriptingImplementation.IL2CPP);
            PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.Android,ManagedStrippingLevel.Low);
            PlayerSettings.SetIl2CppCodeGeneration(NamedBuildTarget.Android,Il2CppCodeGeneration.OptimizeSize);
            PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.Android,false);
            PlayerSettings.SetGraphicsAPIs(BuildTarget.Android,new[]{GraphicsDeviceType.OpenGLES3});
            PlayerSettings.colorSpace=ColorSpace.Linear;
            PlayerSettings.insecureHttpOption=InsecureHttpOption.NotAllowed;
            PlayerSettings.stripEngineCode=true;
            var icon=AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/Brand/AppIcon.png");
            if(icon) {
                PlayerSettings.SetIcons(NamedBuildTarget.Unknown,new[]{icon},IconKind.Any);
            }
            // Use the Input System for both touch and AR tracked poses.
            var player=new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/ProjectSettings.asset")[0]);
            var handler=player.FindProperty("activeInputHandler");
            if(handler!=null){handler.intValue=1;player.ApplyModifiedPropertiesWithoutUndo();}
            ConfigureAR();
            ConfigurePlugin();
            AssetDatabase.SaveAssets();
            Debug.Log("Brrcade configured for offline play and optional ARCore.");
        }

        static void ConfigureAR()
        {
            if (!EditorBuildSettings.TryGetConfigObject(XRGeneralSettings.k_SettingsKey, out XRGeneralSettingsPerBuildTarget settings))
            {
                settings=ScriptableObject.CreateInstance<XRGeneralSettingsPerBuildTarget>();
                AssetDatabase.CreateAsset(settings,"Assets/XR/XRGeneralSettingsPerBuildTarget.asset");
                EditorBuildSettings.AddConfigObject(XRGeneralSettings.k_SettingsKey,settings,true);
            }
            const BuildTargetGroup group=BuildTargetGroup.Android;
            if (!settings.HasManagerSettingsForBuildTarget(group))settings.CreateDefaultManagerSettingsForBuildTarget(group);
            var general=settings.SettingsForBuildTarget(group);
            var manager=settings.ManagerSettingsForBuildTarget(group);
            // On-demand initialization keeps the camera, AR install dialog
            // and XR subsystems out of the menu and camera-free matches.
            general.InitManagerOnStart=false;
            const string loader="UnityEngine.XR.ARCore.ARCoreLoader";
            if (!manager.activeLoaders.Any(l=>l && l.GetType().FullName==loader)
                && !XRPackageMetadataStore.AssignLoader(manager,loader,group))
                throw new InvalidOperationException("Cannot configure ARCore loader");
            var ar=ARCoreSettings.GetOrCreateSettings();
            if (!AssetDatabase.Contains(ar)) AssetDatabase.CreateAsset(ar,"Assets/XR/ARCoreSettings.asset");
            ar.requirement=ARCoreSettings.Requirement.Optional;
            ar.depth=ARCoreSettings.Requirement.Optional;
            ARCoreSettings.currentSettings=ar;
            foreach (UnityEngine.Object item in new UnityEngine.Object[]{settings,general,manager,ar})EditorUtility.SetDirty(item);
        }

        static void ConfigurePlugin()
        {
            if(AssetImporter.GetAtPath("Assets/Plugins/Android/Akhada.cpp") is PluginImporter source){
                source.SetCompatibleWithAnyPlatform(false);
                source.SetCompatibleWithEditor(false);
                source.SetCompatibleWithPlatform(BuildTarget.Android,true);
                source.SaveAndReimport();
            }
            if(AssetImporter.GetAtPath("Assets/Plugins/x86_64/Akhada.dll") is PluginImporter binary){
                binary.SetCompatibleWithAnyPlatform(false);
                binary.SetCompatibleWithEditor(true);
                binary.SetEditorData("CPU","x86_64");
                binary.SetEditorData("OS","Windows");
                binary.SetCompatibleWithPlatform(BuildTarget.StandaloneWindows64,true);
                binary.SetCompatibleWithPlatform(BuildTarget.Android,false);
                binary.SaveAndReimport();
            }
        }

        [MenuItem("Brrcade/Build APK")]
        public static void Android(){
            Configure();
            EditorUserBuildSettings.buildAppBundle=false;
            Build(BuildTarget.Android,"Brrcade.apk");
        }
        [MenuItem("Brrcade/Build Windows test player")]
        public static void Windows(){Build(BuildTarget.StandaloneWindows64,"Windows/Brrcade.exe");}
        public static void Tests(){Build(BuildTarget.StandaloneWindows64,"Tests/Brrcade.exe","BRRCADE_QA");}
        // Unity's XR Simulation input provider needs an Editor play session.
        // Run PlayTests.Run with BRRCADE_TOUR=xr to exercise plane tracking.
        public static void AndroidProbe(){
            Configure();
            EditorUserBuildSettings.buildAppBundle=false;
            Build(BuildTarget.Android,"Diagnostics/NativeProbe.apk","BRRCADE_DIAGNOSTIC");
        }
        static void Build(BuildTarget target,string name,string define=null)
        {
            var folder=Environment.GetEnvironmentVariable("BRRCADE_BUILD_DIR")??Path.GetFullPath("../Builds");
            var path=Path.Combine(folder,name);
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            // The ARCore plug-in ships only on Android. Leaving its settings
            // in Resources on Windows produces a missing-script warning.
            const string arSource="Assets/XR/Resources/ARCoreRuntimeSettings.asset";
            const string arOutside="Assets/XR/Settings/ARCoreRuntimeSettings.asset";
            static void Relocate(string from,string to){
                string error=AssetDatabase.MoveAsset(from,to);
                if(!string.IsNullOrEmpty(error))throw new BuildFailedException(error);
            }
            if(File.Exists(arOutside) && !File.Exists(arSource))Relocate(arOutside,arSource);
            bool exclude=target!=BuildTarget.Android && File.Exists(arSource);
            if(exclude)Relocate(arSource,arOutside);
            BuildReport report;
            try{
                report=BuildPipeline.BuildPlayer(new BuildPlayerOptions{
                    target=target,scenes=new[]{Main},locationPathName=path,options=BuildOptions.StrictMode,
                    extraScriptingDefines=define==null?Array.Empty<string>():new[]{define}
                });
            }finally{if(exclude)Relocate(arOutside,arSource);}
            var s=report.summary;
            if(s.result!=BuildResult.Succeeded || s.totalErrors>0)
                throw new BuildFailedException(s.result+" with "+s.totalErrors+" errors");
            // Unity's build report includes intermediate files. Report the
            // exact APK length so the test handoff and size gate agree.
            ulong bytes=target==BuildTarget.Android?(ulong)new FileInfo(path).Length:s.totalSize;
            if(target==BuildTarget.Android && bytes>500000000UL)
                throw new BuildFailedException("APK exceeds size budget");
            Debug.Log($"Built {path}  {bytes} bytes | {s.totalErrors} errors | {s.totalWarnings} warnings");
        }
    }
}
