using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;

namespace Heisenet.Editor
{
    // XR Management's generic helper preloads XRSimulationSettings even
    // when the XR Simulation loader is off. It lives in an Editor assembly
    // and cannot be deserialized by a player. Preserve every runtime object.
    public sealed class PlayerAssets : IPreprocessBuildWithReport
    {
        public int callbackOrder=>1000;
        public void OnPreprocessBuild(BuildReport report){
            var current=PlayerSettings.GetPreloadedAssets();
            var release=current.Where(asset=>asset &&
                asset.GetType().FullName!="UnityEditor.XR.Simulation.XRSimulationSettings").ToArray();
            if(current.Length!=release.Length)PlayerSettings.SetPreloadedAssets(release);
        }
    }
}
