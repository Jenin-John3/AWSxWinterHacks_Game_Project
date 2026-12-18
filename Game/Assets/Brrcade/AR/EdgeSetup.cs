using UnityEngine;
using UnityEngine.XR.ARFoundation;
using UnityEngine.XR.ARSubsystems;
using static UnityEngine.Mathf;

namespace Brrcade
{
    public sealed partial class Tabletop
    {
        readonly Vector3[] evidence=new Vector3[176];
        ARPointCloudManager clouds;
        Vector3 patch;
        float sampleAt,patchUntil,patchRadius;
        int consistent;
        Ray rayA;
        bool measured;
        float length=.30f;
        public bool FromEdge=>measured;
        public bool CanMeasure=>!joining || !byHand && received!=null && received[1]>=.12f;
        public float EdgeLength=>joining && received!=null?received[1]:length;
        public bool Measuring=>Step==Placement.EdgeA || Step==Placement.EdgeB;
        public bool Approximate{get;private set;}
        public void ChooseLength(float metres){
            if(Step==Placement.EdgeSize && float.IsFinite(metres))length=Clamp(metres,.12f,2);
        }
        public void UseEdge(){
            if(!Ready || !CanMeasure)return;
            warning=null;measured=false;Approximate=false;
            canPlace=false;surface=reference=null;
            Step=joining || Step==Placement.EdgeSize?Placement.EdgeA:Placement.EdgeSize;
        }
        void EdgeAim(){
            if(!Ready){canPlace=false;return;}
            var ray=Eye.ScreenPointToRay(Eye.pixelRect.center);
            canPlace=Step==Placement.EdgeA?SurfaceFit.ValidRay(ray):
                SurfaceFit.FromEnds(rayA,ray,EdgeLength,out _,out _);
        }
        bool EdgeTap(Vector2 screen){
            var ray=Eye.ScreenPointToRay(screen);
            if(!SurfaceFit.ValidRay(ray)){Hint("Tilt the phone down towards the edge.");return false;}
            if(Step==Placement.EdgeA){
                rayA=ray;canPlace=false;Step=Placement.EdgeB;warning=null;return true;
            }
            if(!SurfaceFit.FromEnds(rayA,ray,EdgeLength,out var a,out var b)){
                Hint("Keep the phone still and tap the other end. Go back to redo A.");return false;
            }
            measured=true;warning=null;
            A=a;B=b;surface=reference=null;
            if(joining){
                pose=TableFrame.Resolve(A,B,received);
                Layout=(float[])received.Clone();Step=Placement.Review;
            }else{
                var centre=(a+b)*.5f;
                pose=new Pose(centre,TableFrame.Axes(a,b));Step=Placement.Adjust;
            }
            return true;
        }
        public bool FirstEnd(out Vector3 point){
            point=default;
            if(Step!=Placement.EdgeB || !Ready)return false;
            // Before the second tap the exact depth is unknown. Show A on
            // its original ray only as a screen guide, never as an anchor.
            point=rayA.GetPoint(.62f);return true;
        }

        void ClearPatch(){
            consistent=0;patchUntil=sampleAt=patchRadius=0;Approximate=false;
        }
        void FindPatch(Ray ray){
            if(!clouds || !clouds.enabled || Step!=Placement.Scan && Step!=Placement.PointA ||
               Time.unscaledTime<sampleAt || !SurfaceFit.ValidRay(ray))return;
            sampleAt=Time.unscaledTime+.14f;
            int count=0;
            foreach(var cloud in clouds.trackables){
                if(cloud.trackingState!=TrackingState.Tracking || !cloud.positions.HasValue)continue;
                var pts=cloud.positions.Value;var scores=cloud.confidenceValues;
                var transform=cloud.transform;
                int stride=Max(1,pts.Length/420);
                for(int i=0;i<pts.Length && count<evidence.Length;i+=stride){
                    if(scores.HasValue && i<scores.Value.Length && scores.Value[i]<.43f)continue;
                    var point=transform.TransformPoint(pts[i]);
                    var delta=point-ray.origin;
                    if(delta.y>-.09f || delta.sqrMagnitude>12.25f || Vector3.Dot(delta,ray.direction)<.12f)continue;
                    if(Vector3.Cross(delta,ray.direction).sqrMagnitude>.20f)continue;
                    evidence[count++]=point;
                }
                if(count==evidence.Length)break;
            }
            if(!SurfaceFit.Patch(evidence,count,ray,out var centre,out float radius)){
                if(Time.unscaledTime>=patchUntil)consistent=0;
                return;
            }
            bool same=consistent>0 && Abs(centre.y-patch.y)<.016f && (centre-patch).sqrMagnitude<radius*radius;
            consistent=same?Min(5,consistent+1):1;
            patch=centre;patchRadius=radius;
            if(consistent>=3)patchUntil=Time.unscaledTime+.54f;
        }
        bool PatchHit(Ray ray,out Vector3 position){
            position=default;
            return consistent>=3 && Time.unscaledTime<patchUntil && SurfaceFit.Level(ray,patch.y,out position) &&
                   (patch-position).sqrMagnitude<patchRadius*patchRadius;
        }
#if UNITY_EDITOR_WIN
        internal void WithoutDetectedSurfaces(){
            if(planes && (planes.enabled || rays.enabled || clouds.enabled)){
                Detectors(false);canPlace=false;
            }
        }
#endif
        void Detectors(bool enable){
            if(planes)planes.enabled=enable;
            if(rays)rays.enabled=enable;
            if(clouds)clouds.enabled=enable;
            ClearPatch();
        }
    }
}
