using UnityEngine;
using static UnityEngine.Mathf;

namespace Brrcade
{
    // All coordinates below are local to a single AR session in metres.
    // No camera image, feature point or ray is put on the wire.
    public static class SurfaceFit
    {
        public static bool ValidRay(Ray r)=>r.direction.y<-.21f && float.IsFinite(r.origin.sqrMagnitude);
        public static bool FromEnds(Ray first,Ray last,float length,out Vector3 a,out Vector3 b){
            a=b=default;
            if(!ValidRay(first) || !ValidRay(last) || !float.IsFinite(length) || length<.12f || length>4.5f)return false;
            // A known level edge supplies scale even before a plane is found.
            // At depth h below the lower camera both rays become linear in h.
            // Solve |offset + rate*h| = length with a unique positive root.
            float y=Min(first.origin.y,last.origin.y);
            Vector3 u=first.direction/-first.direction.y,v=last.direction/-last.direction.y;
            var p=first.origin+u*(first.origin.y-y);
            var q=last.origin+v*(last.origin.y-y);
            var offset=TableFrame.Flat(q-p);
            var rate=TableFrame.Flat(v-u);
            float aa=rate.sqrMagnitude,ab=Vector3.Dot(offset,rate),c=offset.sqrMagnitude-length*length;
            // Exclude parallel rays, ambiguous solutions, and poor baselines
            // where a large camera translation would dominate the estimate.
            if(aa<.0081f || offset.sqrMagnitude>length*length*.36f || c>=0)return false;
            float h=(Sqrt(ab*ab-aa*c)-ab)/aa;
            if(!float.IsFinite(h) || h<.115f || h>3.2f)return false;
            a=p+h*u;b=q+h*v;
            if((a-first.origin).sqrMagnitude>36 || (b-last.origin).sqrMagnitude>36)return false;
            return float.IsFinite(a.sqrMagnitude+b.sqrMagnitude) && Abs((a-b).magnitude-length)<.002f;
        }
        public static bool Level(Ray ray,float height,out Vector3 point){
            point=default;
            if(ray.direction.y>-.1f)return false;
            float range=(height-ray.origin.y)/ray.direction.y;
            if(!float.IsFinite(range) || range<.09f || range>6f)return false;
            point=ray.GetPoint(range);
            return true;
        }

        // Move by the finger's displacement on the chosen level. The mat
        // never jumps to the touch point or switches height during a drag.
        public static bool Drag(Ray from,Ray to,Vector3 centre,out Vector3 result){
            result=centre;
            if(!Level(from,centre.y,out var a) || !Level(to,centre.y,out var b))return false;
            var next=centre+TableFrame.Flat(b-a);
            if(!float.IsFinite(next.sqrMagnitude) || (next-to.origin).sqrMagnitude>36f)return false;
            result=next;return true;
        }

        // A small, well-spread patch of real AR feature points can be useful
        // before ARCore classifies a whole plane. Never accept a solitary hit,
        // a line of points along a wall or evidence far from the target.
        public static bool Patch(Vector3[] points,int count,Ray centre,out Vector3 at,out float radius){
            at=default;radius=0;
            if(!ValidRay(centre) || points==null || count<9)return false;
            count=Min(points.Length,count);
            float best=0;
            for(int k=0;k<count;k++){
                float y=points[k].y;
                if(!Level(centre,y,out var target))continue;
                float r=Clamp(Vector3.Distance(centre.origin,target)*.38f,.13f,.36f);
                if((points[k]-target).sqrMagnitude>r*r)continue;
                int n=0;
                float x=0,z=0,xx=0,zz=0,xz=0,wy=0;
                for(int j=0;j<count;j++){
                    var d=points[j]-target;
                    if(Abs(d.y)>.012f || d.sqrMagnitude>r*r)continue;
                    n++;x+=d.x;z+=d.z;wy+=points[j].y;
                    xx+=d.x*d.x;zz+=d.z*d.z;xz+=d.x*d.z;
                }
                if(n<9)continue;
                x/=n;z/=n;
                if(x*x+z*z>r*r*.29f)continue;
                xx=xx/n-x*x;zz=zz/n-z*z;xz=xz/n-x*z;
                float small=(xx+zz-Sqrt(Max(0,(xx-zz)*(xx-zz)+4*xz*xz)))*.5f;
                if(small<.00105f)continue;
                float score=n*(1-1.3f*(x*x+z*z)/(r*r))/(.4f+Vector3.Distance(centre.origin,target));
                if(score<=best || !Level(centre,wy/n,out var level))continue;
                best=score;at=level;radius=r;
            }
            return best>0;
        }
    }
}
