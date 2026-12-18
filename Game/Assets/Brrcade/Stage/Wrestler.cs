using UnityEngine;
using static UnityEngine.Mathf;

namespace Brrcade
{
    // Poses are authored in the fighter's local ring coordinates. End effectors
    // are solved after torso motion so a change of shoulder height doesn't slide
    // a planted foot. All contact markers use the referee's animation ticks.
    public sealed partial class Wrestler
    {
        public readonly Figure Figure;
        public readonly Transform Root;
        readonly Transform body,hips,chest,head,jaw,scarf,tuft;
        readonly bool kullu;
        readonly Limb[] hands=new Limb[2],legs=new Limb[2];
        readonly Transform[] eyes=new Transform[2],brows=new Transform[2],ears=new Transform[2];
        readonly Vector3 bindHips,bindJaw;
        float gait,blink,flash;
        int stamp=-1;
        Vector3 visual;
        Quaternion facing;
        bool placed,landed;
        Move lastAction;
        public string Name=>kullu?"Kullu":"Mirchi";
        public float MoveSpeed{get;private set;}
        public Wrestler(Transform parent,bool isKullu)
        {
            kullu=isKullu;Figure=new Figure(Name,parent);Root=Figure.Root;
            body=Figure["Root"];hips=Figure["Pelvis"];chest=Figure["Chest"];head=Figure["Head"];
            jaw=Figure["Jaw"];scarf=Figure["Scarf"];tuft=Figure["Pom"];
            bindHips=hips.localPosition;bindJaw=jaw.localPosition;
            for(int i=0;i<2;i++){
                var key=i==0?"L":"R";
                hands[i]=new Limb(body,Figure["Arm"+key],Figure["Fore"+key],Figure["Glove"+key]);
                legs[i]=new Limb(body,Figure["Thigh"+key],Figure["Shin"+key],Figure["Foot"+key]);
                eyes[i]=Figure["Eyes"+key];brows[i]=Figure["Brow"+key];ears[i]=Figure["Ear"+key];
            }
        }
        sealed class Limb
        {
            readonly Transform space,upper,lower,tip;
            readonly Vector3 lowerRest,tipRest;
            readonly float a,b;
            public Limb(Transform frame,Transform first,Transform second,Transform end){
                space=frame;upper=first;lower=second;tip=end;
                lowerRest=lower.localPosition;tipRest=tip.localPosition;
                a=lowerRest.magnitude;b=tipRest.magnitude;
            }
            public void Solve(Vector3 target,Vector3 pole,Quaternion orientation,float stretch)
            {
                Vector3 from=space.InverseTransformPoint(upper.position);
                Vector3 delta=target-from;
                float length=Max(.001f,delta.magnitude);
                float k=Clamp(length/(a+b),1,stretch);
                float u=a*k,v=b*k;
                float d=Clamp(length,Abs(u-v)+.003f,u+v-.0001f);
                Vector3 forward=delta/length;
                Vector3 bend=Vector3.ProjectOnPlane(pole,forward);
                if(bend.sqrMagnitude<.001f)bend=Vector3.ProjectOnPlane(Vector3.forward,forward);
                if(bend.sqrMagnitude<.001f)bend=Vector3.right;
                float w=(u*u+d*d-v*v)/(2*d);
                var elbow=forward*w+bend.normalized*Sqrt(Max(0,u*u-w*w));
                lower.localPosition=lowerRest*k;
                tip.localPosition=tipRest*k;
                upper.rotation=space.rotation*Quaternion.FromToRotation(lowerRest,elbow);
                lower.rotation=space.rotation*Quaternion.FromToRotation(tipRest,forward*d-elbow);
                tip.rotation=space.rotation*orientation;
            }
        }
        struct Stance {
            public Vector3 l,r,left,right;
            public Vector3 le,re,gl,gr;
            public float crouch,side,rise,lunge,lean,turn,tilt,look,nod,roll,skew,fall,twist,grin,flinch,flare;
        }
        static float Ramp(float a,float b,float t){float u=Clamp01((t-a)/(b-a));return u*u*(3-2*u);}
        static float Bell(float a,float peak,float b,float t)=>Ramp(a,peak,t)*(1-Ramp(peak,b,t));
        static Vector3 V(float x,float y,float z)=>new Vector3(x,y,z);
        static Vector3 Aim(Vector3 a,Vector3 b,float t)=>Vector3.LerpUnclamped(a,b,t);
        static Quaternion E(float x,float y,float z)=>Quaternion.Euler(x,y,z);
        public void Snap(){placed=false;stamp=-1;flash=0;gait=0;landed=false;lastAction=Move.Free;}
        public void Display(float clock,float excitement=0,int kit=0,bool mirror=false){
            MoveSpeed=0;placed=false;
            var s=Idle(clock);
            s.look+=Sin(clock*1.05f)*5;s.tilt+=2*Cos(clock);
            if(kullu){
                float pump=.28f+.18f*Sin(clock*2.6f);
                s.r=V(.37f,1.184f+pump*.185f,.35f);
                s.l=V(-.37f,1.01f,.461f);s.turn=-15;s.look=12;s.roll=3;
            }else{
                s.l=V(-.25f,1.274f+.041f*Sin(clock*3),.416f);s.r=V(.372f,1.11f,.468f);s.turn=17;s.look=-14;s.roll=-4;
            }
            Celebrate(ref s,kit==0?excitement:0,clock);
            Armed(ref s,kit,Move.Free,clock,0,0,3,true,mirror);
            Pose(s,clock);
        }
        Stance Idle(float t){
            float pulse=Sin(t*(kullu?3.4f:4.2f));
            return new Stance{
                l=V(-.247f,1.265f+pulse*.034f,.469f),r=V(.307f,1.176f-pulse*.031f,.417f),
                left=V(-.257f,.16f,.184f),right=V(.248f,.16f,-.164f),
                le=V(0,-12,0),re=V(0,13,0),gl=V(-13,10,11),gr=V(-9,-9,-12),
                crouch=.099f-.019f*pulse,lean=8+1.2f*pulse,turn=13,look=-11,roll=1.8f*Sin(t*1.82f),
                nod=-3+2*pulse,side=.022f*Cos(t*2.3f),grin=.2f+.07f*pulse
            };
        }
        public void Play(Frame game,int seat,float t,float dt,float elapsed,float packetAge=0,Footwork motion=null)
        {
            var p=game.Side(seat);
            var velocity=p.Velocity;
            Vector3 goal=motion!=null?motion.Preview(game,seat,packetAge,out velocity):p.Position;
            bool mine=motion!=null && motion.Owns(seat);
            Quaternion aim=Quaternion.LookRotation(p.Forward);
            if(!placed || (visual-goal).sqrMagnitude>2.25f){visual=goal;facing=aim;placed=true;stamp=p.Stamp;}
            if(p.Stamp!=stamp){
                stamp=p.Stamp;
                if(p.Damage>0)flash=.58f;
            }
            float response=mine?62:motion!=null && (motion.Owns(0) || motion.Owns(1))?36:53;
            float blend=1-Exp(-dt*response);
            visual=Vector3.Lerp(visual,goal,blend);
            facing=Quaternion.Slerp(facing,aim,1-Exp(-dt*37));
            Root.localPosition=visual;Root.localRotation=facing;
            float speed=velocity.magnitude;
            float walk=Clamp01(speed/1.45f);
            gait+=dt*(6.4f+speed*4.1f);
            var s=Idle(t);
            Move state=p.Action;
            int kit=game.Gear(seat);
            if(state!=lastAction){landed=state==Move.Down && (lastAction==Move.Thrown || lastAction==Move.Finished);lastAction=state;}
            float age=Min(p.Duration,p.Age+Clamp(packetAge*60,0,2.99f));
            float progress=p.Duration>0?age/p.Duration:0;
            MoveSpeed=0;
            if(game.phase==1){
                float enter=1-game.ms/3200f;
                float delay=seat*.19f;
                float boast=Bell(.02f+delay,.3f+delay,.81f+delay,enter);
                s.turn+=boast*(kullu?35:-35);
                s.crouch+=.136f*Bell(.09f+delay,.19f+delay,.29f+delay,enter);
                s.rise+=.17f*Bell(.21f+delay,.30f+delay,.42f+delay,enter);
                Celebrate(ref s,boast,t);
            }else if(game.phase==3){
                bool win=game.winner==seat+1;
                float settle=Ramp(0,.42f,elapsed);
                if(game.winner==3){s.grin=.94f;s.look+=25*Sin(t*2);}
                else if(win)Celebrate(ref s,settle,t);
                else {
                    Fall(ref s,Ramp(0,.36f,elapsed));
                    s.skew=13*settle;s.look=19*Sin(t);
                    s.flinch=.8f+.18f*Sin(2*t);
                    s.r=V(.27f,1.428f,.42f);
                    s.left.y+=.052f*Abs(Sin(t*4));
                }
            }else switch(state){
                case Move.Free:
                case Move.Guard:{
                    MoveSpeed=speed;
                    Vector3 dir=Quaternion.Inverse(facing)*velocity.normalized;
                    float stride=Sin(gait)*walk;
                    float step=p.Ice?.12f:.246f;
                    float lift=p.Ice?.026f:.126f;
                    s.left+=dir*(step*stride)+Vector3.up*(lift*walk*Max(0,Cos(gait)));
                    s.right-=dir*(step*stride)-Vector3.up*(lift*walk*Max(0,-Cos(gait)));
                    s.l.z-=stride*.13f;s.r.z+=stride*.13f;
                    s.turn+=stride*9;s.lean+=walk*dir.z*10;
                    s.tilt-=walk*dir.x*12;s.rise+=.052f*Abs(stride);
                    if(mine){
                        float prep=motion.WindUp(seat,out int strike);
                        if(prep>0 && !p.Safe && p.Energy>=Gear.Energy(kit,strike)){
                            s.crouch+=.052f*prep;s.turn-=12f*prep;s.l.z-=.113f*prep;
                            s.lean+=3.2f*prep;
                        }
                    }
                    if(p.Velocity.sqrMagnitude>26f){
                        s.crouch+=.115f;s.lean+=14*dir.z;s.tilt-=13*dir.x;
                    }
                    if(state==Move.Guard){
                        s.lean=-9;s.crouch=.105f;
                        s.l=V(-.168f,1.27f,.429f);s.r=V(.168f,1.27f,.429f);
                        s.gl.x=s.gr.x=-37;s.nod=13;s.turn=0;
                    }
                    break;
                }
                case Move.Punch:{
                    if(kit!=0)break;
                    bool cross=p.Combo==1 && age<8 || p.Combo==2 && age>=8;
                    float d=cross?-1:1;
                    float wind=Bell(0,4,8,age),jab=Bell(3.6f,8.4f,19,age);
                    s.turn+=d*(jab*37-wind*31);s.crouch+=.078f*wind;
                    if(p.Chain==6){s.crouch+=.083f*wind;s.rise+=.109f*jab;}
                    s.lunge+=.143f*jab;s.lean+=16*jab-12*wind;s.look-=s.turn*.6f;
                    Vector3 glove=V(-d*(.19f-.072f*jab),1.105f+.037f*jab,.78f);
                    if(cross){s.r=Aim(s.r,glove,jab);s.r.z-=wind*.265f;s.gr=V(0,-4,14);}
                    else{s.l=Aim(s.l,glove,jab);s.l.z-=wind*.265f;s.gl=V(0,4,-14);}
                    break;
                }
                case Move.Kick:{
                    if(kit!=0)break;
                    float wind=Bell(0,8,16,age),drive=Bell(7,15,30,age);
                    s.crouch+=.13f*wind;s.turn-=38*drive;s.lean-=29*drive;
                    s.tilt+=13*drive;s.look+=25*drive;
                    s.right=Aim(s.right,V(.18f,.437f,.208f),wind);
                    s.right=Aim(s.right,V(.059f,.872f,.86f),drive);
                    s.re=V(-58*drive,11*drive,-5);
                    s.l+=V(-.236f,0,-.37f)*drive;s.r+=V(.14f,.022f,-.28f)*drive;
                    s.lunge=(.158f+Clamp((game.Side(1-seat).Position-p.Position).magnitude-1.25f,0,.51f)*.88f)*drive;s.rise=.052f*drive;
                    break;
                }
                case Move.Grab:
                case Move.Hold:{
                    float reach=state==Move.Hold?1:Bell(2,12,30,age);
                    s.crouch+=.117f*reach;s.turn*=1-reach;s.lean+=2*reach;
                    s.l=Aim(s.l,V(-.31f,.893f,.737f),reach);
                    s.r=Aim(s.r,V(.31f,.893f,.737f),reach);
                    s.lunge-=.061f*reach;s.nod-=8*reach;
                    if(state==Move.Hold){s.side+=.027f*Sin(t*27);s.grin=.82f;}
                    break;
                }
                case Move.Held:
                    s.skew=4*Sin(t*21);s.lean=-8;s.turn=0;s.nod=-7;
                    s.r=V(.51f,1.27f,.27f);s.l=V(-.49f,1.24f,.265f);
                    s.grin=.99f;s.crouch+=.09f;break;
                case Move.Slam:{
                    float load=Bell(0,8,16,age),hop=Bell(7,17,26,age),drop=Bell(18,26,47,age);
                    s.crouch+=load*.175f+drop*.211f;s.rise+=.261f*hop;
                    s.l=Aim(Aim(s.l,V(-.145f,1.727f,.426f),hop),V(-.143f,.45f,.761f),drop);
                    s.r=Aim(Aim(s.r,V(.145f,1.727f,.426f),hop),V(.143f,.45f,.761f),drop);
                    s.lean+=37*drop-21*hop;s.lunge+=.134f*drop;s.nod-=10*drop;
                    s.right.y+=.118f*hop;s.left.z+=.099f*hop;
                    break;
                }
                case Move.Launch:
                case Move.Finish:{
                    bool special=state==Move.Finish;
                    float land=special?39:26;
                    float up=Bell(1,land*.61f,land,age),drop=Bell(land*.68f,land,p.Duration,age);
                    s.crouch+=.19f*Bell(-12,0,11,age)+drop*.228f;
                    s.rise+=up*(special?.35f:.094f);
                    s.turn+=-24*up+22*drop;s.lean+=drop*32-up*22;
                    s.l=Aim(Aim(V(-.28f,.823f,.645f),V(-.305f,1.614f,.462f),up),V(-.312f,.387f,.633f),drop);
                    s.r=Aim(Aim(V(.28f,.823f,.645f),V(.305f,1.614f,.462f),up),V(.312f,.387f,.633f),drop);
                    s.grin=.96f;
                    break;
                }
                case Move.Thrown:
                case Move.Finished:{
                    bool special=state==Move.Finished;
                    float land=special?39:26;
                    float k=Clamp01(age/land);
                    float arc=Sin(k*PI);
                    s.lunge+=.54f*arc;s.rise+=(special?1.73f:1.34f)*arc;
                    s.fall=278*Ramp(.05f,.995f,k);
                    s.rise+=.83f*(1-Cos(s.fall*Deg2Rad))*(1-Ramp(.80f,1,k));
                    s.twist=special?360*Ramp(.05f,.94f,k):0;
                    s.skew=13*arc;s.grin=1;s.flinch=Ramp(.66f,.93f,k);
                    s.l=V(-.83f,1.28f,.19f);s.r=V(.83f,1.28f,.19f);
                    s.left.y+=.19f*arc;s.right.y+=.26f*arc;
                    s.rise+=.402f*Ramp(.8f,1,k);
                    if(k>.76f) {
                        float relax=Ramp(.76f,1,k);
                        s.l=Aim(s.l,V(-.863f,1.164f,.156f),relax);s.r=Aim(s.r,V(.782f,.88f,.121f),relax);
                        s.crouch*=1-relax;s.lean*=1-relax;
                    }
                    break;
                }
                case Move.Down:Fall(ref s,landed?1:Ramp(0,.34f,progress));break;
                case Move.Rise:
                    Fall(ref s,1-Ramp(.03f,.79f,progress));
                    s.crouch+=.161f*Bell(.41f,.73f,1,progress);
                    s.lean+=29*Bell(.47f,.74f,1,progress);break;
                case Move.Hit:
                case Move.Break:
                case Move.Block:{
                    float hurt=Bell(-.27f,.14f,1,progress);
                    s.tilt+=hurt*(p.Stamp%2==0?9:-8);
                    s.lean-=hurt*28;s.nod-=hurt*16;s.grin=hurt;
                    s.flinch=hurt;
                    if(state==Move.Block){s.l=V(-.147f,1.21f,.446f);s.r=V(.147f,1.23f,.421f);}
                    else {s.l.x-=hurt*.19f;s.r.x+=hurt*.19f;s.l.z-=hurt*.215f;s.r.z-=hurt*.215f;}
                    break;
                }
            }
            if(game.phase==3)kit=0;
            Armed(ref s,kit,state,t,age,p.Duration,Vector3.Distance(p.Position,game.Side(1-seat).Position),false);
            Pose(s,t);
            flash=Max(0,flash-dt*5);
        }
        static void Fall(ref Stance s,float k){
            s.fall=-82*k;s.rise+=.402f*k;s.crouch*=1-k;
            s.lean*=1-k;s.flinch=k;s.grin=.9f*k;
            s.l=Aim(s.l,V(-.863f,1.164f,.156f),k);s.r=Aim(s.r,V(.782f,.88f,.121f),k);
        }
        void Celebrate(ref Stance s,float k,float t){
            if(k<=0)return;
            float pump=Sin(t*7.1f)*.5f+.5f;
            s.grin+=.85f*k;s.lean-=13*k;s.flare=k;
            if(kullu){
                s.l=Aim(s.l,V(-.705f,1.586f+pump*.098f,.128f),k);
                s.r=Aim(s.r,V(.705f,1.586f+pump*.098f,.128f),k);
                s.turn+=k*Sin(t*4)*18;s.nod-=k*pump*13;
            }else{
                s.r=Aim(s.r,V(.478f,1.707f,.139f),k);s.l=Aim(s.l,V(-.535f,.749f,.254f),k);
                s.skew+=k*(6+3*Sin(t*6));s.rise+=.13f*k*pump;
                s.left.y+=k*pump*.144f;
            }
        }
        void Pose(Stance s,float t)
        {
            // Rotate the entire figure around its centre of mass during a throw.
            var spin=E(s.fall,s.twist,s.skew);
            var pivot=V(0,.83f,0);
            body.localRotation=spin;
            // For a horizontal fall the pelvis sits just above the mat.
            body.localPosition=V(0,s.rise,s.lunge)+pivot-spin*pivot-Vector3.up*(.83f*(1-Cos(s.fall*Deg2Rad)));
            hips.localPosition=bindHips+V(s.side,-s.crouch,.01f);
            hips.localRotation=E(0,s.turn*.28f,0);
            chest.localRotation=E(s.lean,s.turn*.72f,s.tilt);
            head.localRotation=E(s.nod,s.look,s.roll);
            jaw.localPosition=bindJaw+V(0,-.006f*s.grin,0);
            jaw.localScale=V(1+.18f*s.grin,1+.46f*s.grin,1);
            scarf.localRotation=E(16*Sin(t*4)+s.lean,13*Sin(t*3.8f),-9*Sin(t*5.3f));
            tuft.localRotation=E(2*Sin(t*4.5f),2*Sin(t*2.38f),2*Cos(t*3.7f));
            blink=Max(s.flinch,Bell(0,.074f,.17f,Repeat(t+(kullu?1.1f:2.3f),kullu?4.34f:3.42f)));
            for(int i=0;i<2;i++){
                float k=i==0?-1:1;
                eyes[i].localScale=V(1,Max(.08f,1-blink),1);
                brows[i].localRotation=E(0,0,k*(s.flare*9-s.flinch*23+Sin(t*2.23f)*3));
                ears[i].localRotation=E(-9*Sin(t*2.6f),0,k*(s.flinch*27-5*Sin(t*4)));
                hands[i].Solve(i==0?s.l:s.r,V(k*.97f,-1,-.9f),Quaternion.Euler(i==0?s.gl:s.gr),1.16f);
                legs[i].Solve(i==0?s.left:s.right,V(k*.26f,.1f,1),Quaternion.Euler(i==0?s.le:s.re),1.19f);
            }
            if(equipped!=0)props[equipped].Root.rotation=body.rotation*grip;
            Figure.Light(flash,Color.white);
        }
    }
}
