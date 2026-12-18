using UnityEngine;
using static UnityEngine.Mathf;
using static Brrcade.Paint;

namespace Brrcade
{
    public sealed partial class BrrcadeGame
    {
        static readonly string[] moveIcons={"","Punch","Kick","Grab","Slam"};
        static readonly string[] moveLabels={"","PUNCH","KICK","GRAPPLE","SLAM"};
        static readonly Vector2 homeStick=new Vector2(204,702);
        readonly float[] pushed=new float[5];
        int button,stickId=int.MinValue;
        Vector2 stick,stickBase=homeStick;
        float lastStrike,cheerTime;
        void ResetInput(){button=0;stickId=int.MinValue;stick=Vector2.zero;stickBase=homeStick;}
        Vector2 ActionCenter(int i)=>i switch{
            1=>new Vector2(W-304,762),2=>new Vector2(W-121,717),
            3=>new Vector2(W-375,593),_=>new Vector2(W-201,530)
        };
        static float Diameter(int i)=>i==1?167:i==2?165:i==3?148:157;
        void Drive(){
            button=input.Attack;
            if(input.Closed){ResetInput();return;}
            bool moving=false;
            for(int i=0;i<input.Count;i++){
                var p=input.points[i];
                bool left=p.start.x<431 && p.start.y>462;
                if(!p.ended && left && (p.id==stickId || stickId==int.MinValue)){
                    if(p.id!=stickId){
                        stickId=p.id;
                        if((p.start-homeStick).sqrMagnitude>132*132)
                            stickBase=new Vector2(Clamp(p.start.x,123,331),Clamp(p.start.y,561,766));
                        else stickBase=homeStick;
                    }
                    Vector2 dir=p.at-stickBase;dir.y*=-1;
                    stick=dir.normalized*Clamp01((dir.magnitude-6)/72);
                    moving=true;
                    continue;
                }
                if(!p.began || button>0 || left)continue;
                float nearest=999;
                for(int j=1;j<=4;j++){
                    float d=Vector2.Distance(p.at,ActionCenter(j));
                    if(d<Diameter(j)*.5f+13 && d<nearest){button=j;nearest=d;}
                }
            }
            if(!moving){stickId=int.MinValue;stickBase=homeStick;stick=input.Keys;}
            if(button==0)return;
            pushed[button]=Now+.142f;
            if(Now-lastStrike<.073f){button=0;return;}
            var side=frame.Side(Seat);
            if(side.Action==Move.Held && button!=3 || side.Action==Move.Down || side.Action==Move.Rise ||
                side.Action==Move.Finished || side.Action==Move.Thrown){
                button=0;return;
            }
            sound.Rumble(0);lastStrike=Now;
        }
        void Rotate(){
            bool watch=Fan;
            float gap=watch?24:445;
            int n=input.Fingers(new Rect(gap,158,W-2*gap,watch?536:716),
                out var a,out _,out float zoom,out _);
            if(n>0 || input.Wheel!=0){
                if(input.Wheel!=0)zoom=Sign(input.Wheel)>0?1.1f:.91f;
                court.Orbit(n==1?a.delta:Vector2.zero,zoom);
            }
        }
        void Pad(){
            var me=frame.Side(Seat);
            Vector2 center=stickBase;
            bool guarding=me.Action==Move.Guard || me.Action==Move.Block;
            var edge=guarding?Mint:Paper;
            ui.Dot(center.x,center.y,249,Alpha(Deep,.65f));
            ui.Dot(center.x,center.y,244,Alpha(edge,.72f),4);
            ui.Dot(center.x,center.y,215,Alpha(Frost,.25f),2);
            for(int i=0;i<4;i++){
                float a=i*PI*.5f;
                ui.Dot(center.x+Cos(a)*94,center.y+Sin(a)*94,11,edge);
            }
            Vector2 knob=center+new Vector2(stick.x,-stick.y)*90;
            ui.Dot(knob.x,knob.y+6,119,Alpha(Deep,.48f));
            ui.Dot(knob.x,knob.y,117,edge);
            ui.Dot(knob.x,knob.y,104,guarding?Mint:Frost);
            ui.Dot(knob.x,knob.y,89,Alpha(Blue,.27f),3);
            if(guarding)ui.Icon("Lock",knob.x,knob.y,51,Dark);
            else ui.Dot(knob.x,knob.y,23,Alpha(Blue,.67f));
            bool hold=me.Action==Move.Hold,grabbed=me.Action==Move.Held;
            int kit=frame.Gear(Seat);
            bool canFinish=hold && frame.Side(1-Seat).Health<=30 && me.Energy>=20;
            for(int i=1;i<=4;i++){
                var pos=ActionCenter(i);
                float pressed=Clamp01((pushed[i]-Now)*12);
                float d=Diameter(i)-pressed*12;
                bool low=grabbed?i!=3 || me.Energy<9:hold?i==3 || i==4 && me.Energy<20:
                    me.Energy<Gear.Energy(kit,i)+me.Surcharge(i);
                bool counter=me.Chain==5 && !hold && !grabbed && i==1;
                bool prompt=!low && (counter || grabbed && i==3 || hold && i==4 || !hold && i==2 && me.Combo==2);
                var paint=low?Line:i==1?Gold:i==2?Sky:i==3?Frost:Red;
                Color ink=low?Dull:Night;
                if(prompt){
                    ui.Dot(pos.x,pos.y,d+32+9*Sin(clock*16),Alpha(Sun,.63f),5);
                    paint=Sun;ink=Dark;
                }
                ui.Dot(pos.x,pos.y+6,d+9,Alpha(Deep,.92f));
                ui.Dot(pos.x,pos.y+2,d+3,Alpha(Night,.94f));
                ui.Dot(pos.x,pos.y,d,paint);
                ui.Dot(pos.x,pos.y,d-14,Alpha(White,.71f),3);
                bool armed=kit!=0 && !hold && !grabbed;
                string icon=hold && i<=2?"Again":grabbed && i==3?"Arrow":
                    armed && i==1?Gear.Icons[kit]:armed && i==2?"Heavy":moveIcons[i];
                ui.Icon(icon,pos.x,pos.y-d*.089f,d*.48f,ink);
                string caption=counter?"COUNTER":i==3 && grabbed?"ESCAPE":i==4 && canFinish?"FINISH":i<=2 && hold?"THROW":
                    armed && i==1?Gear.Quick[kit]:armed && i==2?Gear.Heavy[kit]:moveLabels[i];
                ui.Mid(caption,pos.x,pos.y+d*.213f,(int)(d*.163f),ink,Face.Title,d*.9f);
            }
        }
        void Ringside(){
            float x=53;
            ui.Box(x,754,435,95,Alpha(Night,.94f),27);
            ui.Icon("Eye",x+55,802,52,Sky);
            ui.Label("SPECTATING",x+111,783,315,26,Paper,Face.Sport);
            ui.Label(frame.fans+" watching   /   "+frame.cheers+" cheers",x+111,821,312,23,Frost,Face.Bold);
            bool ok=frame.Playing && link.Connected && Now-cheerTime>=1.33f;
            if(ui.Button(W-396,741,349,101,"CHEER","Cheer",Dye.Sun,ok,39)){
                link.Cheer();cheerTime=Now;
            }
        }
    }
}
