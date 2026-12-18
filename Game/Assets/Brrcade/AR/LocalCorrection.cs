using UnityEngine;
using static UnityEngine.Mathf;

namespace Brrcade
{
    public sealed partial class Tabletop
    {
        // A small per-viewer offset relative to the local anchor. The original
        // five shared measurements, combat space and other views never move.
        Vector3 correction,priorCorrection;
        float trim,priorTrim;
        public Pose RingPose{
            get{
                if(!Confirmed || !steady)return RawPose;
                return new Pose(filtered.position+filtered.rotation*correction,
                    filtered.rotation*Quaternion.Euler(0,trim,0));
            }
        }
        public int LiftCm=>RoundToInt(correction.y*100);
        public void ResetTrim(){trim=0;correction=Vector3.zero;}
        public void SaveTrim(){priorCorrection=correction;priorTrim=trim;}
        public void UndoTrim(){correction=priorCorrection;trim=priorTrim;}
        public void Turn(float degrees){
            if(Tracking && float.IsFinite(degrees))trim=Clamp(trim+degrees,-35,35);
        }
        public void Lift(int direction){
            if(Tracking)correction.y=Clamp(correction.y+.01f*direction,-.12f,.12f);
        }
        public void Slide(Vector2 prev,Vector2 now){
            if(!Tracking || !Confirmed)return;
            float height=RingPose.position.y;
            if(!SurfaceFit.Level(Eye.ScreenPointToRay(prev),height,out var a) ||
               !SurfaceFit.Level(Eye.ScreenPointToRay(now),height,out var b))return;
            var shift=TableFrame.Flat(correction+Quaternion.Inverse(filtered.rotation)*(b-a));
            float heightOffset=correction.y;
            correction=Vector3.ClampMagnitude(shift,Clamp(Width*.62f,.18f,.75f));
            correction.y=heightOffset;
        }
    }
}
