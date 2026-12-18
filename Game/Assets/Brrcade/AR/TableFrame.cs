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
        public static float[] Encode(Vector3 a,Vector3 b,Pose pose,float width){
            var inv=Quaternion.Inverse(Axes(a,b));
            var v=inv*Flat(pose.position-a);
            float heading=(inv*pose.rotation).eulerAngles.y;
            return new[]{width,Flat(b-a).magnitude,v.x,v.z,Mathf.DeltaAngle(0,heading)};
        }
        public static Pose Resolve(Vector3 a,Vector3 b,float[] layout){
            Quaternion axes=Axes(a,b);
            var p=a+axes*new Vector3(layout[2],0,layout[3]);
            p.y=(a.y+b.y)*.5f;
            return new Pose(p,axes*Quaternion.Euler(0,layout[4],0));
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
