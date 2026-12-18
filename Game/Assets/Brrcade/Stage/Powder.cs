using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

namespace Brrcade
{
    // Flakes, steam, cold breath, impact rays and confetti all share one draw.
    // Motion is local to the floor, including when the viewer walks around it.
    sealed class Powder
    {
        // Reserve eight quads for the flight and tail in the same draw.
        const int Count=220,Snow=140,Max=(Count+Snow+8)*4;
        Vector3 throwFrom,throwTo;
        float flight=-1;
        readonly Mesh mesh;
        readonly Transform space;
        readonly List<Vector3> verts=new List<Vector3>(Max),uv=new List<Vector3>(Max);
        readonly List<Color32> shades=new List<Color32>(Max);
        readonly int[] indices=new int[Max/4*6];
        readonly Grain[] grains=new Grain[Count];
        readonly Vector4[] flakes=new Vector4[Snow];
        int cursor;
        uint seed=402301;
        Vector3 right,up,eye,forward;
        float inverseProjection;
        float U(){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return (seed&65535)/65535f;}
        struct Grain {
            public Vector3 pos,speed;
            public Color32 color;
            public float gravity,life,age,size,spin,angle,aspect;
            public int kind;
        }
        static readonly Color32 milk=new Color32(240,255,255,225),ice=new Color32(86,227,255,246),
            gold=new Color32(255,207,50,255),red=new Color32(255,69,65,255);
        public Powder(Transform parent)
        {
            space=parent;
            var view=new GameObject("Weather and confetti");
            view.transform.SetParent(space,false);
            mesh=new Mesh{name="Powder"};
            mesh.MarkDynamic();
            view.AddComponent<MeshFilter>().sharedMesh=mesh;
            var renderer=view.AddComponent<MeshRenderer>();
            renderer.sharedMaterial=new Material(Resources.Load<Shader>("Shaders/Flurries"));
            renderer.shadowCastingMode=ShadowCastingMode.Off;renderer.receiveShadows=false;
            renderer.lightProbeUsage=LightProbeUsage.Off;renderer.reflectionProbeUsage=ReflectionProbeUsage.Off;
            for(int i=0;i<Max/4;i++){
                int j=i*6,k=i*4;
                indices[j]=k;indices[j+1]=k+1;indices[j+2]=k+2;
                indices[j+3]=k;indices[j+4]=k+2;indices[j+5]=k+3;
            }
            for(int i=0;i<Snow;i++){
                float a=U()*2*PI,r=Sqrt(U())*4.38f;
                flakes[i]=new Vector4(r*Cos(a),U()*4.45f,r*Sin(a),U());
            }
        }
        public void Clear(){flight=-1;System.Array.Clear(grains,0,Count);}
        public void Throw(Vector3 from,Vector3 to,float t){
            throwFrom=from;throwTo=to;flight=t;
        }
        void Snowball(){
            if(flight<0)return;
            for(int i=7;i>=0;i--){
                float t=flight-i*.017f;
                if(t<0)continue;
                var pos=Vector3.Lerp(throwFrom,throwTo,t);
                pos.y+=4*2.04f*t*(1-t);
                if(i==0)Quad(pos,.245f,1,0,new Color32(255,255,255,255),1,3);
                else Quad(pos,.173f-.016f*i,1,t*2,i%2==0?milk:ice,(8-i)*.116f,1);
            }
            flight=-1;
        }
        public void Splat(Vector3 spot,bool melted){
            for(int i=0;i<28;i++){
                float a=2*PI*(i+U())/28, v=1.4f+U()*2.7f;
                Vector3 side=new Vector3(Cos(a),0,Sin(a));
                Add(new Grain{pos=spot+side*.1f+Vector3.up*.12f,
                    speed=side*v+Vector3.up*(.81f+U()*3.42f),
                    color=melted && i%3==0?gold:i%3==1?ice:milk,
                    gravity=11,life=.31f+U()*.24f,size=.096f+U()*.085f,
                    kind=i%4==0?4:1,aspect=1,angle=a,spin=U()*9-4});
            }
        }
        void Add(Grain p){grains[cursor]=p;cursor=(cursor+1)%Count;}
        public void Breath(Vector3 origin,Vector3 forward,bool chai=false){
            Add(new Grain{pos=origin,speed=forward*(.34f+U()*.24f)+new Vector3((U()-.5f)*.25f,.26f+U()*.29f,0),
                color=chai?new Color32(255,231,161,151):new Color32(219,245,255,130),life=.42f+U()*.32f,
                gravity=-.14f,size=.16f+U()*.044f,aspect=.82f});
        }
        public void Burst(Vector3 pos,bool heavy,bool guard,bool down){
            // Brief directional glints read on a small phone without flashing the whole view.
            if(right.sqrMagnitude>.5f){
                int rays=heavy?9:5;
                float phase=U()*PI;
                for(int j=0;j<rays;j++){
                    float angle=phase+2*PI*(j+U()*.4f)/rays;
                    Vector3 dir=right*Cos(angle)+up*Sin(angle);
                    if(down && dir.y<-.24f)continue;
                    Add(new Grain{pos=pos+dir*.14f,speed=dir*(heavy?6.1f:4.4f),
                        color=guard?ice:j%2==0?milk:gold,life=heavy?.145f:.108f,
                        size=(heavy?.205f:.13f)*(.82f+U()*.36f),kind=1,angle=angle,aspect=.118f});
                }
            }
            int n=heavy?30:12;
            for(int i=0;i<n;i++){
                float a=2*PI*(i+U())/n;
                Vector3 dir=new Vector3(Cos(a),0,Sin(a));
                float radius=(.26f+U()*.71f)*(heavy?1.35f:1);
                Add(new Grain{
                    pos=pos+dir*.11f,speed=dir*(radius*4.28f)+Vector3.up*(down?1.4f+U()*2.83f:(U()-.24f)*4),
                    color=i%4==0?milk:guard?ice:i%3==1?gold:down?milk:red,size=.052f+U()*.065f,
                    gravity=down?11:5,life=(heavy?.28f:.16f)+.17f*U(),kind=i%3==0?2:1,angle=a,spin=U()*6-3,
                    aspect=i%3==0?1:.29f
                });
            }
        }
        public void Trail(Vector3 pos,Vector3 vel){
            Add(new Grain{pos=pos,speed=vel*-.13f+new Vector3(U()-.5f,.08f+U()*.51f,U()-.5f),
                color=ice,life=.22f+U()*.16f,gravity=3,size=.04f+U()*.06f,kind=2,aspect=.76f,spin=9*U()});
        }
        public void Celebrate(Vector3 pos,int amount){
            for(int i=0;i<amount;i++){
                float a=U()*2*PI;
                var dir=new Vector3(Cos(a),0,Sin(a));
                int mod=i%4;
                Add(new Grain{pos=pos+dir*.51f,speed=dir*(.19f+U()*2.1f)+Vector3.up*(2f+U()*3f),
                    gravity=5.2f,life=.89f+U()*.81f,size=.046f+U()*.051f,aspect=.27f+U()*.44f,
                    color=mod==0?gold:mod==1?ice:mod==2?red:milk,kind=i%4==0?2:1,angle=a,spin=U()*19-9});
            }
        }
        void Quad(Vector3 p,float size,float aspect,float turn,Color32 tint,float alpha,int kind,bool ambient=false){
            if(alpha<.015f)return;
            // In a close-up or a walking AR view, a near flake can otherwise
            // fill the lens. Depth and geometry use the same scaled mat space.
            float depth=Vector3.Dot(p-eye,forward);
            if(depth<=.01f)return;
            float maximum=ambient?(kind==4?.026f:.010f):kind==3?.102f:.057f;
            size=Min(size,depth*inverseProjection*maximum);
            if(ambient)alpha*=Clamp01((depth-.14f)*.72f);
            float u=Cos(turn)*size,v=Sin(turn)*size;
            var a=u*right+v*up;
            var b=(-v*right+u*up)*aspect;
            verts.Add(p-a-b);verts.Add(p-a+b);verts.Add(p+a+b);verts.Add(p+a-b);
            uv.Add(new Vector3(-1,-1,kind));uv.Add(new Vector3(-1,1,kind));
            uv.Add(new Vector3(1,1,kind));uv.Add(new Vector3(1,-1,kind));
            tint.a=(byte)(tint.a*Clamp01(alpha));
            shades.Add(tint);shades.Add(tint);shades.Add(tint);shades.Add(tint);
        }
        public void Draw(Camera view,float t,float dt,bool storm,bool economy,bool ar)
        {
            verts.Clear();uv.Clear();shades.Clear();
            var q=Quaternion.Inverse(space.rotation)*view.transform.rotation;
            right=q*Vector3.right;up=q*Vector3.up;forward=q*Vector3.forward;
            eye=space.InverseTransformPoint(view.transform.position);
            inverseProjection=1/Max(.01f,Abs(view.projectionMatrix.m11));
            int n=(storm?Snow:63)*(economy?2:3)/3;
            if(ar)n=n*2/3;
            for(int i=0;i<n;i++){
                var p=flakes[i];
                float x=p.x+.29f*Sin(.92f*t+p.x*4+p.w*9);
                float y=Repeat(p.y-t*(.39f+p.w*.42f),4.42f);
                float z=p.z+.17f*Cos(.78f*t+p.y*4);
                if(ar && y>2.54f)continue;
                bool crystal=i%(storm?6:9)==0;
                float size=crystal?.062f+p.w*.041f:.014f+p.w*.026f;
                Quad(new Vector3(x,y,z),size,1,crystal?t*.54f+p.w*9:0,milk,
                    Min(storm?.93f:crystal?.87f:.62f,Min(y*2,((ar?2.54f:4.42f)-y)*1.6f)),crystal?4:i%9==0?2:1,true);
            }
            for(int i=0;i<Count;i++){
                ref var p=ref grains[i];if(p.age>=p.life)continue;
                p.age+=dt;p.pos+=p.speed*dt;p.speed.y-=p.gravity*dt;
                if(p.pos.y<0){p.age=p.life;continue;}
                p.angle+=p.spin*dt;
                float v=Clamp01(p.age/p.life);
                bool vapor=p.kind==0;
                float size=p.size*(vapor?.37f+v:1.11f-v*.83f);
                float alpha=vapor?4*v*(1-v)*(1-v):Min(1,(1-v)*3.5f);
                Quad(p.pos,size,p.aspect,p.angle,p.color,alpha,p.kind);
            }
            Snowball();
            mesh.Clear(false);
            mesh.SetVertices(verts);mesh.SetUVs(0,uv);mesh.SetColors(shades);
            mesh.SetTriangles(indices,0,verts.Count/4*6,0,false);
            mesh.bounds=new Bounds(Vector3.up*2,Vector3.one*16);
        }
    }
}
