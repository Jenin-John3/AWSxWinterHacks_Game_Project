using UnityEngine;

namespace Brrcade
{
    // Two ordered landmarks define a right-handed horizontal reference. ARCore
    // supplies the metric scale. Never stretch a ring to fit a bad measurement.
    public static class TableFrame
    {
        public const float NominalDiameter=7.6f;
        public const float MinWidth=.24f,MaxWidth=3.6f;
        public static Vector3 Flat(Vector3 v)=>new Vector3(v.x,0,v.z);
        public static Quaternion Axes(Vector3 a,Vector3 b) =>
            Quaternion.LookRotation(Vector3.Cross(Flat(b-a).normalized,Vector3.up),Vector3.up);
        public static bool Pair(Vector3 a,Vector3 b,float expected,out string problem)
        {
            float span=Flat(b-a).magnitude;
            if(Mathf.Abs(b.y-a.y)>.05f){problem="Use two points on the same level.";return false;}
            if(span<.12f){problem="Pick points at least 12 cm apart.";return false;}
            if(span>4.5f){problem="Choose closer points on the surface.";return false;}
            if(expected>0 && Mathf.Abs(span-expected)>Mathf.Max(.045f,expected*.12f)){
                problem="Distance differs. Tap the same points in order.";return false;
            }
            problem=null;return true;
        }
        public static bool Direction(Vector3 a,Vector3 tap,float expected,out Vector3 b){
            b=a;
            var baseline=Flat(tap-a);
            float length=baseline.magnitude;
            if(!float.IsFinite(length) || !float.IsFinite(expected) || expected<.12f || expected>4.5f ||
               length<.08f || Mathf.Abs(a.y-tap.y)>.05f || Mathf.Abs(length-expected)>Mathf.Max(.055f,expected*.28f))return false;
            // Use both endpoints when accurate. If only the direction can
            // be trusted, retain A and use the host's known reference length.
            b=Pair(a,tap,expected,out _)?tap:a+baseline*(expected/length);
            return true;
        }
        public static float[] Encode(Vector3 a,Vector3 b,Pose pose,float width){
            var inv=Quaternion.Inverse(Axes(a,b));
            var v=inv*Flat(pose.position-a);
            float heading=(inv*pose.rotation).eulerAngles.y;
            return new[]{width,Flat(b-a).magnitude,v.x,v.z,Mathf.DeltaAngle(0,heading)};
        }
        public static Pose Resolve(Vector3 a,Vector3 b,float[] layout){
            Quaternion axes=Axes(a,b);
            // Centre any measurement error between both fingertips. Never
            // stretch the table, the ring or a fighter to match a bad span.
            var p=a+axes*new Vector3(layout[2]+(Flat(b-a).magnitude-layout[1])*.5f,0,layout[3]);
            p.y=(a.y+b.y)*.5f;
            return new Pose(p,axes*Quaternion.Euler(0,layout[4],0));
        }
        public static Pose Steady(Pose last,Pose next,float seconds)
        {
            // Filter only the anchor estimate in world space. Camera pose is
            // never smoothed, and re-localisation jumps must apply immediately.
            var delta=next.position-last.position;
            float distance=delta.magnitude;
            float turn=Quaternion.Angle(last.rotation,next.rotation);
            if(distance>.065f || turn>6 || seconds>.25f)return next;
            float gain=1-Mathf.Exp(-Mathf.Max(0,seconds)*Mathf.Lerp(9,34,Mathf.InverseLerp(.004f,.05f,distance)));
            if(distance>.0018f)last.position+=delta*gain;
            if(turn>.22f)last.rotation=Quaternion.Slerp(last.rotation,next.rotation,gain);
            return last;
        }
        public static Vector2 ToRing(Vector2 stick,Quaternion camera,Quaternion ring){
            // Project the camera right vector instead of the view direction.
            // At an overhead viewing angle forward has no horizontal component.
            var right=Flat(Quaternion.Inverse(ring)*(camera*Vector3.right));
            if(right.sqrMagnitude<.01f)right=Vector3.Cross(Vector3.up,Flat(Quaternion.Inverse(ring)*(camera*Vector3.forward)));
            if(right.sqrMagnitude<.01f)right=Vector3.right;
            right.Normalize();
            Vector3 fwd=Vector3.Cross(right,Vector3.up);
            var dir=Vector3.ClampMagnitude(right*stick.x+fwd*stick.y,1);
            return new Vector2(dir.x,dir.z);
        }
    }
}
