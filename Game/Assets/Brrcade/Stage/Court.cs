using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;

namespace Brrcade
{
    public enum Shot { Poster, Pick, Waiting, Preview, Match }

    // Only this presenter holds the physical ring transform. The canonical
    // match always runs in local mat units, independent of viewer and scale.
    public sealed class Court
    {
        sealed class Stamp
        {
            public readonly Transform root;
            public readonly Material ink;
            public Stamp(string name,Transform parent,Mesh quad,float kind,int queue){
                ink=new Material(Resources.Load<Shader>("Shaders/Mat")){name=name,renderQueue=queue};
                ink.SetFloat("_Kind",kind);
                root=Surface(name,parent,quad,ink);
                root.localRotation=Quaternion.Euler(90,0,0);
            }
            public void Draw(Vector3 pos,float radius,float depth,float opacity,float heading=0,float aspect=1){
                root.localPosition=pos+Vector3.up*depth;
                root.localRotation=Quaternion.Euler(90,heading,0);
                root.localScale=new Vector3(radius*2,radius*2*aspect,1);
                ink.SetFloat("_Life",opacity);
            }
            public void Show(bool show){if(root.gameObject.activeSelf!=show)root.gameObject.SetActive(show);}
        }
        static Transform Surface(string name,Transform parent,Mesh quad,Material surface)
        {
            var g=new GameObject(name);
            var tr=g.transform;tr.SetParent(parent,false);
            g.AddComponent<MeshFilter>().sharedMesh=quad;
            var r=g.AddComponent<MeshRenderer>();
            r.sharedMaterial=surface;r.shadowCastingMode=ShadowCastingMode.Off;r.receiveShadows=false;
            r.reflectionProbeUsage=ReflectionProbeUsage.Off;r.lightProbeUsage=LightProbeUsage.Off;
            return tr;
        }
        static Mesh Quad(){
            var mesh=new Mesh{name="Stamp"};
            mesh.vertices=new[]{new Vector3(-.5f,-.5f,0),new Vector3(-.5f,.5f,0),new Vector3(.5f,.5f,0),new Vector3(.5f,-.5f,0)};
            mesh.uv=new[]{Vector2.zero,Vector2.up,Vector2.one,Vector2.right};
            mesh.triangles=new[]{0,1,2,0,2,3};
            mesh.RecalculateBounds();mesh.UploadMeshData(true);return mesh;
        }
        readonly Transform root,mat,back;
        readonly Material sky;
        readonly Wrestler[] cast;
        readonly Figure trophy;
        readonly Stands stands;
        readonly Powder powder;
        readonly Camera studio;
        readonly Stamp shade,warm,hint,bounds,landing;
        int splashed=-1;
        readonly Stamp[] shadows=new Stamp[2],ice=new Stamp[2];
        readonly int[] stamps={-1,-1};
        readonly float[] breath=new float[2],trail=new float[2];
        int cheers=-1,round=-1;
        Vector3 follow;
        float yaw,pitch=30,distance=1,kick,nextSteam;
        bool ar,poseChanged,prize;
        Shot last;
        public Camera Eye{get;private set;}
        public bool Economy;
        public Transform Mat=>mat;
        public readonly Footwork Motion=new Footwork();
        public Vector2 ToRing(Vector2 dir)=>TableFrame.ToRing(dir,Eye.transform.rotation,mat.rotation);
        public Vector2 ToStick(Vector3 dir){
            var x=ToRing(Vector2.right);var y=ToRing(Vector2.up);var v=new Vector2(dir.x,dir.z);
            return new Vector2(Vector2.Dot(x,v),Vector2.Dot(y,v));
        }
        public Vector3 Screen(Vector3 p)=>Eye.WorldToScreenPoint(mat.TransformPoint(p));
        public Court(Transform parent)
        {
            studio=new GameObject("Ringside camera").AddComponent<Camera>();
            studio.transform.SetParent(parent,false);
            studio.tag="MainCamera";studio.clearFlags=CameraClearFlags.SolidColor;
            studio.backgroundColor=new Color32(10,25,48,255);
            studio.allowHDR=false;studio.nearClipPlane=.05f;studio.farClipPlane=51f;
            studio.useOcclusionCulling=false;
            Eye=studio;
            var quad=Quad();
            sky=new Material(Resources.Load<Shader>("Shaders/Snowfield")){mainTexture=Resources.Load<Texture2D>("Ink/Village")};
            back=Surface("Mountain market",studio.transform,quad,sky);
            root=new GameObject("Tabletop anchor space").transform;root.SetParent(parent,false);
            mat=new GameObject("Winter Akhada").transform;mat.SetParent(root,false);
            new Figure("Akhada",mat);
            cast=new[]{new Wrestler(mat,false),new Wrestler(mat,true)};
            stands=new Stands(mat);
            trophy=new Figure("Trophy",mat);
            powder=new Powder(mat);
            for(int i=0;i<2;i++){
                ice[i]=new Stamp("Black ice",mat,quad,1,2910);
                shadows[i]=new Stamp("Footing",mat,quad,0,2950);
            }
            shade=new Stamp("Contact",mat,quad,0,2900);
            shade.Draw(Vector3.zero,5.02f,-.38f,.84f);
            warm=new Stamp("Chai break",mat,quad,2,2920);
            landing=new Stamp("Snowball",mat,quad,4,2914);
            landing.Show(false);
            hint=new Stamp("Next chai",mat,quad,3,2916);
            bounds=new Stamp("Placement guide",mat,quad,3,2960);
            Reset();
        }
        public void Reset(){
            yaw=0;pitch=30;distance=1;follow=Vector3.zero;round=-1;cheers=-1;
            kick=0;poseChanged=true;Motion.Clear();
            powder.Clear();foreach(var actor in cast)actor.Snap();
        }
        public void Orbit(Vector2 delta,float zoom){
            yaw=Repeat(yaw-delta.x*.21f+180,360)-180;
            pitch=Clamp(pitch-delta.y*.135f,13,69);
            distance=Clamp(distance/Clamp(zoom,.66f,1.5f),.72f,1.55f);
        }
        void Position(Tabletop table,Shot shot){
            bool active=table!=null && table.Displaying;
            if(active!=ar || poseChanged || last!=shot){
                ar=active;poseChanged=false;last=shot;
                studio.enabled=!ar;back.gameObject.SetActive(!ar);
                foreach(var actor in cast)actor.Snap();
                powder.Clear();
            }
            Eye=ar?table.Eye:studio;
            bool shown=!ar || table.Visible;
            if(root.gameObject.activeSelf!=shown)root.gameObject.SetActive(shown);
            if(ar){
                if(!shown)return;
                var p=table.RingPose;
                root.SetPositionAndRotation(p.position,p.rotation);
                root.localScale=Vector3.one*(table.Width/TableFrame.NominalDiameter);
                mat.localPosition=Vector3.up*.38f;
            }else{
                root.SetPositionAndRotation(Vector3.zero,Quaternion.identity);
                root.localScale=Vector3.one;mat.localPosition=Vector3.zero;
            }
        }
        void Lens(Vector3 eye,Vector3 center,float fov,float axis,float time)
        {
            if(ar)return;
            float aspect=studio.aspect;
            var lens=studio.transform;
            lens.position=eye;
            lens.LookAt(center);
            // Move both eye and aim on impact. Never perturb an AR pose.
            lens.position+=lens.up*(Sin(173*time)*kick)+lens.right*(Sin(122*time)*kick*.37f);
            studio.fieldOfView=fov;studio.ResetProjectionMatrix();
            var matrix=studio.projectionMatrix;
            matrix.m02=1-2*axis;studio.projectionMatrix=matrix;
            float h=80*Tan(fov*.5f*Deg2Rad),w=h*aspect;
            back.localPosition=new Vector3(w*(.5f-axis),0,40);
            back.localScale=new Vector3(w*1.003f,h*1.003f,1);
            float u=Min(1,aspect*.5625f);
            // Preserve the bunting and enough ground on extra-wide screens.
            float v=Max(.76f,Min(1,1.77778f/aspect));
            sky.SetVector("_Crop",new Vector4(u,v,.5f+.28f*(1-u)*Sin(time*.09f),1-v*.5f));
        }
        void Portrait(Shot shot,int hero,float t,float focus,float axis,Frame f,int previewGear)
        {
            bool single=shot==Shot.Pick;
            bool lobby=shot==Shot.Waiting;
            bool armed=lobby && f!=null && (f.g0!=0 || f.g1!=0);
            for(int i=0;i<2;i++){
                var actor=cast[i];
                bool hide=single && i!=hero;
                if(actor.Root.gameObject.activeSelf==hide)actor.Root.gameObject.SetActive(!hide);
                shadows[i].Show(!hide);if(hide)continue;
                int side=lobby?(i^hero):i;
                float dir=side==0?1:-1;
                float a=single?-11+Sin(t*.91f)*14+focus:dir*(armed?-18:-25);
                var pos=new Vector3(single?0:dir*(armed?.774f:.874f),0,single?0:side==0?.075f:-.075f);
                actor.Root.localRotation=Quaternion.Euler(0,a,0);
                actor.Root.localPosition=pos;
                actor.Display(t,single?Max(0,.82f-Abs(Repeat(t*.47f,4)-1)*2):.018f,
                    single?previewGear:lobby && f!=null?f.Gear(side):0,lobby && side==0);
                shadows[i].Draw(pos,.876f,.018f,.86f,a,.63f);
            }
            float width=single?(previewGear!=0?3.37f:3.04f):3.48f;
            width*=Max(1,1.69f/studio.aspect);
            float fov=2*Atan(width*.5f/5.6f)*Rad2Deg;
            if(lobby)fov*=armed?1.17f:1.046f;
            Lens(new Vector3(.085f*Sin(t*.44f),1.82f,5.55f),new Vector3(0,1.17f,0),fov,axis,t);
        }
        void Angles(Frame f,float elapsed,float t,float dt,float axis)
        {
            Vector3 middle=Vector3.zero;
            float gap=3.04f,late=0,heading=yaw,tilt=pitch;
            float height=.88f,span=5.20f;
            if(f!=null){
                var a=f.Side(0);var b=f.Side(1);
                middle=(a.Position+b.Position)*.5f;
                gap=Vector3.Distance(a.Position,b.Position);
                if(f.phase==1){
                    float u=Clamp01(f.ms/3200f);
                    float k=SmoothStep(0,1,u);
                    heading-=k*21;tilt=Lerp(tilt,13,k);
                    span=Lerp(span,4.27f,k);height=Lerp(height,1.23f,k);
                }
                if(f.phase==3 && f.winner!=3){
                    late=SmoothStep(0,1,Clamp01((elapsed-.45f)/1.05f));
                    var winner=f.Side(f.winner-1);
                    middle=Vector3.Lerp(middle,winner.Position,late);
                    tilt=Lerp(tilt,13,late);
                    heading+=DeltaAngle(heading,Atan2(-winner.Forward.x,-winner.Forward.z)*Rad2Deg)*late;
                    span=Lerp(span,4.53f,late);height=Lerp(height,1.63f,late);
                }
            }
            float scale=1+Max(0,1.64f-studio.aspect)*.38f;
            float baseSpan=Max(span+Max(0,gap-3)*.65f* (1-late),(gap+1.91f)/studio.aspect*1.32f*(1-late));
            float radius=baseSpan*Lerp(distance,1,late)*scale;
            float focusScale=Lerp(Lerp(.93f,.47f,InverseLerp(4.2f,8f,radius)),1,late);
            var target=middle*focusScale;
            follow=Vector3.Lerp(follow,target,1-Exp(-dt*(late>.25f?12:7)));
            var center=follow+Vector3.up*height;
            float fov=Lerp(43f,35f,late);
            var facing=Quaternion.Euler(tilt,heading,0);
            var pos=center-facing*Vector3.forward*(radius*.5f/Tan(fov*.5f*Deg2Rad));
            Lens(pos,center,fov,Lerp(.5f,axis,late),t);
        }
        void React(int index,Fighter p)
        {
            if(stamps[index]==p.Stamp)return;
            bool fire=stamps[index]>=0;
            stamps[index]=p.Stamp;
            if(!fire || p.Event==Impact.None)return;
            if(p.Event==Impact.Miss){stands.Miss();return;}
            if(p.Event==Impact.Burst){
                for(int j=0;j<4;j++)powder.Trail(p.Position-p.Velocity*(j*.017f)+Vector3.up*.054f,p.Velocity);
                return;
            }
            bool heavy=p.Event==Impact.Crash || p.Event==Impact.Tumble || p.Event==Impact.Knockout || p.Event==Impact.Counter || p.Event==Impact.Boot && p.Damage>=14;
            bool block=p.Event==Impact.Parry || p.Event==Impact.Escape;
            bool ground=heavy && (p.Action==Move.Down || p.Action==Move.Lose || p.Action==Move.Thrown || p.Action==Move.Finished);
            var where=p.Position+p.Forward*(ground?.06f:.39f)+Vector3.up*(ground?.13f:1.14f);
            powder.Burst(where,heavy,block,ground);
            if(heavy || p.Damage>0)kick=Max(kick,heavy?.101f:.038f);
            stands.Hit(heavy);
        }
        void Action(Frame f,int hero,float elapsed,float t,float dt,float packetAge)
        {
            if(round!=f.round){
                round=f.round;cheers=f.cheers;follow=Vector3.zero;prize=false;splashed=-1;
                stamps[0]=stamps[1]=-1;
                foreach(var actor in cast)actor.Snap();
                powder.Clear();
            }
            bool windup=false;
            for(int i=0;i<2;i++){
                var actor=cast[i^hero];var p=f.Side(i);
                if(!actor.Root.gameObject.activeSelf)actor.Root.gameObject.SetActive(true);
                shadows[i].Show(true);
                actor.Play(f,i,t,dt,elapsed,packetAge,Motion);
                React(i,p);
                if(p.Action==Move.Launch || p.Action==Move.Finish || p.Action==Move.Slam)windup=true;
                var pos=actor.Root.localPosition;
                bool down=p.Action==Move.Lose || p.Action==Move.Down;
                var lift=mat.InverseTransformPoint(actor.Figure["Pelvis"].position).y;
                float altitude=InverseLerp(.84f,2.1f,lift);
                shadows[i].Draw(pos-p.Forward*(down?.32f:0),down?.82f:.78f+.21f*altitude,.023f,
                    .86f-.55f*altitude,actor.Root.localEulerAngles.y,down?1.46f:.71f);
                if(t>=breath[i] && !down && !Economy && p.Action==Move.Free){
                    powder.Breath(mat.InverseTransformPoint(actor.Figure["Jaw"].position)+p.Forward*.17f,p.Forward);
                    breath[i]=t+.045f;
                    if(Repeat(t+i*.87f,2.83f)>.17f)breath[i]+=2.83f-Repeat(t+i*.87f,2.83f);
                }
                if(p.Ice && p.Velocity.sqrMagnitude>.77f && t>=trail[i] && !down){
                    powder.Trail(pos+Vector3.up*.05f,p.Velocity);
                    trail[i]=t+.045f;
                }
            }
            for(int i=0;i<2;i++){
                ice[i].Show(true);
                ice[i].Draw(f.Ice(i),f.Frost,.008f,.98f,i*39);
            }
            var snow=f.snow;
            bool flying=f.phase==2 && snow!=null && snow.Flying(f.Tick);
            bool landed=f.phase==2 && snow!=null && snow.Patch(f.Tick);
            float travel=0;
            landing.Show(flying || landed);
            if(flying){
                travel=Clamp01((f.Tick-snow.at+Min(.065f,packetAge)*60)/snow.flight);
                // The aim stays on the mat. Only the ball follows the arc.
                landing.ink.renderQueue=2930;
                landing.Draw(snow.Spot,snow.size,.021f,.99f);
                landing.ink.SetFloat("_TimeLeft",Max(.01f,1-travel));
                powder.Throw(stands.TossFrom(snow.target),snow.Spot+Vector3.up*.15f,travel);
            }else if(landed){
                int age=f.Tick-snow.at-snow.flight;
                landing.ink.renderQueue=2914;
                landing.Draw(snow.Spot,snow.size,.012f,Clamp01((snow.life-age)/19f));
                landing.ink.SetFloat("_TimeLeft",0);
                if(splashed!=snow.at && age<18){
                    powder.Splat(snow.Spot,snow.hit==4);
                    if(snow.hit==1)stands.Hit(false);else stands.Miss();
                    splashed=snow.at;
                }
            }
            warm.Show(true);warm.Draw(f.Chai,snow?.radius??.84f,.014f,1,-yaw);
            warm.ink.SetFloat("_TimeLeft",f.ChaiTime/12.5f);
            hint.Show(f.ChaiTime<3f);
            if(f.ChaiTime<3f)hint.Draw(Quaternion.Euler(0,90,0)*f.Chai,.83f,.011f,.48f+.31f*Sin(t*9));
            if(t>=nextSteam){
                powder.Breath(f.Chai+Vector3.up*.084f,Vector3.up,true);
                nextSteam=t+(Economy?.47f:f.Boosted?.103f:.23f);
            }
            if(f.cheers>cheers){
                stands.Cheer();
                powder.Celebrate(Quaternion.Euler(0,22.5f*((f.cheers*7)%16),0)*Vector3.forward*3.87f+Vector3.up*.69f,18);
                cheers=f.cheers;
            }
            bool finished=f.phase==3;
            stands.Draw(t,dt,(f.Side(0).Position+f.Side(1).Position)*.5f,f.fans,finished,windup,Economy,flying?snow.target:-1,travel);
            if(finished && f.winner!=3 && elapsed>.48f){
                var p=f.Side(f.winner-1);
                float u=Clamp01((elapsed-.48f)*2.15f);
                if(!prize){
                    prize=true;powder.Celebrate(p.Position+Vector3.up*1.42f,Economy?26:64);
                    stands.Cheer();
                }
                var cup=trophy.Root;
                cup.gameObject.SetActive(true);
                cup.localPosition=p.Position+Vector3.up*(2.61f+.065f*Sin(t*3.2f));
                cup.localScale=Vector3.one*(.58f*(1+2.7f*Pow(u-1,3)+1.7f*Pow(u-1,2)));
                cup.localRotation=Quaternion.Euler(0,t*88,0);
            }
        }
        public void Draw(Shot shot,Tabletop table,Frame f,int hero,float t,float dt,float elapsed,
            float axis=.7f,float spin=0,float packetAge=0,int previewGear=0,int previewSeat=-1)
        {
            Position(table,shot);
            if(!root.gameObject.activeSelf)return;
            kick=Max(0,kick-dt*.53f);
            bool preview=ar && !table.Confirmed;
            bounds.Show(preview);
            if(preview)bounds.Draw(Vector3.zero,3.86f,.032f,.91f+.085f*Sin(t*8));
            bool game=f!=null && shot==Shot.Match;
            stands.Show(game || ar && table.Confirmed);
            bool won=game && f.phase==3 && f.winner!=3 && elapsed>.48f;
            if(!won && trophy.Root.gameObject.activeSelf)trophy.Root.gameObject.SetActive(false);
            if(!game){
                warm.Show(false);hint.Show(false);landing.Show(false);ice[0].Show(false);ice[1].Show(false);
            }
            if(game){
                Action(f,hero,elapsed,t,dt,packetAge);
                if(!ar)Angles(f,elapsed,t,dt,axis);
            }else if(ar || shot==Shot.Preview){
                for(int i=0;i<2;i++){
                    var actor=cast[i^hero];
                    if(!actor.Root.gameObject.activeSelf)actor.Root.gameObject.SetActive(true);
                    actor.Root.localPosition=Vector3.right*(i==0?-1.52f:1.52f);
                    actor.Root.localRotation=Quaternion.Euler(0,i==0?104:-104,0);
                    actor.Display(t,0,i==previewSeat?previewGear:f?.Gear(i)??0);
                    shadows[i].Show(true);
                    shadows[i].Draw(actor.Root.localPosition,.82f,.023f,.85f,0,.71f);
                }
                if(table!=null && table.Confirmed)stands.Draw(t,dt,Vector3.zero,f?.fans??0,false,false,Economy);
                if(!ar)Angles(null,0,t,dt,axis);
            }else Portrait(shot,hero,t,spin,axis,f,previewGear);
            bool storm=game && f.Seconds<=15 && f.phase==2;
            powder.Draw(Eye,t,dt,storm,Economy,ar);
        }
    }
}
