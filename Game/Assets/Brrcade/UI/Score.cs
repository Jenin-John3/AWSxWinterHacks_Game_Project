using UnityEngine;
using static UnityEngine.Mathf;
using static Brrcade.Paint;

namespace Brrcade
{
    public sealed partial class BrrcadeGame
    {
        readonly int[] heard={-1,-1};
        readonly float[] ghost={100,100},fadeUntil=new float[2];
        readonly string[] verdict=new string[2];
        int lastCheer=-1,toll,prevSec,lastThrow,heardSnow,lastHeat;
        bool tipped,sawCombo;
        float spentGlow;
        static string[] Numeric(){
            var labels=new string[101];for(int i=0;i<labels.Length;i++)labels[i]=i.ToString();return labels;
        }
        static readonly string[] numbers=Numeric();
        void ResetBattle(){
            lastThrow=heardSnow=lastHeat=0;throwAgain=cheerTime=-3;
            lastCheer=-1;toll=4;prevSec=76;spentGlow=0;tipped=false;sawCombo=false;
            for(int i=0;i<2;i++){heard[i]=-1;fadeUntil[i]=0;ghost[i]=100;}
        }
        void Events(){
            if(frame.phase==1){
                int now=CeilToInt(frame.ms*.001f);
                if(now>0 && now<toll){toll=now;sound.Play(Cue.Tick);}
            }
            if(frame.phase==2 && frame.Seconds!=prevSec){
                prevSec=frame.Seconds;
                if(prevSec==15)sound.Play(Cue.Storm);
                if(prevSec>0 && prevSec<=5)sound.Play(Cue.Tick);
            }
            if(lastCheer>=0 && frame.cheers>lastCheer)sound.Play(Cue.Crowd);
            lastCheer=frame.cheers;
            var snow=frame.snow;
            if(snow!=null && frame.Playing){
                if(snow.at!=lastThrow && snow.Flying(frame.Tick)){
                    sound.Play(Cue.Swish);
                    lastThrow=snow.at;
                }
                if(snow.hit>0 && snow.at!=heardSnow && snow.Patch(frame.Tick)){
                    if(frame.Tick-snow.at-snow.flight<18){
                        sound.Play(Cue.Splat);
                        if(snow.hit==1 && Seat==snow.target)sound.Rumble(1);
                    }
                    heardSnow=snow.at;
                }
                if(frame.Boosted && snow.hot!=lastHeat){
                    lastHeat=snow.hot;sound.Play(Cue.Chai);
                }
            }
            for(int i=0;i<2;i++){
                Fighter p=frame.Side(i);
                if(heard[i]<0){heard[i]=p.Stamp;ghost[i]=p.Health;}
                if(p.Stamp!=heard[i]){
                    heard[i]=p.Stamp;
                    var hit=p.Event;
                    Cue noise=hit switch{
                        Impact.Catch=>Cue.Catch,Impact.Miss or Impact.Burst=>Cue.Swish,Impact.Counter=>Cue.Kick,Impact.Connect=>Cue.Punch,Impact.Boot=>Cue.Kick,
                        Impact.Crash or Impact.Tumble or Impact.Knockout=>Cue.Slam,Impact.Parry=>Cue.Block,_=>Cue.Pop
                    };
                    if(hit==Impact.Connect || hit==Impact.Boot){
                        noise=frame.Gear(1-i) switch{
                            Gear.Katana=>Cue.Cut,Gear.Scythe=>Cue.Reap,Gear.Spear=>Cue.Point,_=>noise
                        };
                    }
                    sound.Play(noise);
                    if(Seat==i && hit!=Impact.Miss)sound.Rumble(noise==Cue.Slam?3:2);
                    if(p.Damage>0 && i==Seat)spentGlow=Now+.17f;
                    verdict[i]=hit switch{
                        Impact.Burst=>"DASH",Impact.Counter=>"COUNTER",Impact.Escape=>"ESCAPE",
                        Impact.Parry=>p.Chain==5?"PARRY":"BLOCK",Impact.Catch=>"HOLD",Impact.Miss=>"",
                        Impact.Crash=>"SLAM",Impact.Tumble=>"THROW",_=>p.Damage>0?"-"+p.Damage:""
                    };
                    fadeUntil[i]=Now+.58f;
                }
                if(fadeUntil[i]<Now+.24f)ghost[i]=MoveTowards(ghost[i],p.Health,66*delta);
            }
        }
        void Bar(int i){
            var p=frame.Side(i);
            bool left=i==0;
            float w=Min(663,C-199),x=left?C-w-83:C+83;
            Color team=ColorOf(i);
            ui.Box(x,26,w,112,Alpha(Night,.94f),21,left?7:-7);
            ui.Box(x,26,w,112,Alpha(team,.76f),21,left?7:-7,2.7f);
            float a=x+26,b=w-52;
            float hp=Clamp01(p.Health*.01f),sp=Clamp01(p.Energy*.01f);
            string who=NameOf(i);
            ui.Label(who,a,52,b,31,Paper,Face.Sport,left?Align.Left:Align.Right);
            if(i==Seat || Solo && i==1){
                float mx=left?a+171:a+b-177;
                ui.Box(mx-39,38,80,30,team,9);
                ui.Mid(i==Seat?"YOU":"CPU",mx,52,21,Night,Face.Sport,80);
            }
            string zone=p.Warm?"CHAI":p.Ice?"ICE":p.Action==Move.Guard?"GUARD":p.Combo>=2?"COMBO":null;
            if(zone==null && frame.Gear(i)!=0)zone=Gear.Names[frame.Gear(i)];
            if(zone!=null)ui.Mid(zone,a+b*.597f+(left?0:-b*.19f),51,22,p.Warm?Gold:Mint,Face.Sport,105);
            ui.Label(numbers[Clamp(RoundToInt(p.Health),0,100)]+" HP",a,52,b,26,p.Health<=25?Gold:Paper,Face.Bold,left?Align.Right:Align.Left);
            ui.Box(a,76,b,26,Deep,9,1);
            float old=b*Clamp01(.01f*ghost[i]);
            ui.Box(left?a:a+b-old,76,old,26,Paper,9,1);
            ui.Fade(left?a:a+b-b*hp,76,b*hp,26,Color.Lerp(team,White,.17f),team,9,1);
            for(int k=1;k<4;k++)ui.Box(a+k*b*.25f-2,76,4,26,Alpha(Deep,.44f),1,1);
            ui.Box(a,110,b,12,Deep,6);
            ui.Box(left?a:a+b-b*sp,110,b*sp,12,Gold,6);
        }
        void Score(){
            Bar(0);Bar(1);
            bool cold=frame.Seconds<=15;
            ui.Box(C-71,20,142,128,Night,31);
            ui.Box(C-71,20,142,128,cold?Red:Frost,31,0,4);
            ui.Mid(numbers[Clamp(frame.Seconds,0,100)],C,69,63,cold?Gold:Paper,Face.Title,127);
            ui.Mid(frame.Extra?"EXTRA":cold?"FREEZE":"SEC",C,119,21,cold?Sky:Dull,Face.Sport,128);
            if(ui.Tile("Pause",64,83,76))Open(Sheet.Break);
            if(Solo){
                if(ui.Tile("Help",W-64,83,76))Open(Sheet.Help);
            }else if(ui.Tile("Cedar",W-64,83,76))Open(Sheet.Policy);
            if(Now<spentGlow){
                float a=Clamp01((spentGlow-Now)*6);
                ui.Fade(-250,-280,W+500,460,Alpha(Red,.62f*a),Alpha(Red,0));
            }
        }
        void Popup(int seat){
            if(fadeUntil[seat]<=Now || string.IsNullOrEmpty(verdict[seat]))return;
            float t=1-(fadeUntil[seat]-Now)/.58f;
            var pos=court.Screen(frame.Side(seat).Position+Vector3.up*1.96f);
            if(pos.z<=0)return;
            float x=(pos.x-input.Area.xMin)/input.Scale;
            float y=(input.Area.yMax-pos.y)/input.Scale-60*t;
            if(x<0 || x>W)return;
            y=Clamp(y,188,630);
            int size=(int)(49*(.87f+.24f*Sin(PI*t)));
            ui.Opacity=Clamp01(4-4*t);
            ui.Mid(verdict[seat],x+3,y+4,size,Night,Face.Title);
            ui.Mid(verdict[seat],x,y,size,Sun,Face.Title);
            ui.Opacity=1;
        }
        void Coach(){
            if(Fan || !frame.Playing)return;
            var p=frame.Side(Seat);
            int kit=frame.Gear(Seat);
            string quick=Gear.Quick[kit],heavy=Gear.Heavy[kit];
            string advice=null;
            if(p.Action==Move.Held)advice="TAP ESCAPE";
            else if(p.Action==Move.Hold)advice=p.Energy>=20?frame.Side(1-Seat).Health<=30?"TAP FINISH!":"SLAM OR THROW":"TAP THROW";
            else if(p.Action==Move.Finish)advice="THE AVALANCHE!";
            else if(p.Chain==5 && p.Energy>=Gear.Energy(kit,1))advice="QUICK HIT TO COUNTER";
            else if(p.Combo==2){advice=heavy+" TO FINISH THE COMBO";sawCombo=true;}
            else if(p.Energy<Gear.Energy(kit,1))advice="REST OR FIND CHAI";
            else if(into<.69f)advice="FIGHT!";
            else if(!BeenHere && Solo && !tipped){
                if(into<3.7f)advice=kit==Gear.Spear?"KEEP A GAP AND TAP JAB":"MOVE CLOSE AND TAP "+quick;
                else if(into<7.5f && !sawCombo)advice="TRY "+quick+", "+quick+", "+heavy;
                else if(into<11)advice="PULL AWAY TO GUARD";
                else if(into<14)advice="FLICK TWICE TO DASH";
                else {tipped=true;Save("coached",true);}
            }
            if(advice==null && frame.Seconds==15)advice="DEEP FREEZE!";
            if(advice==null)return;
            float w=Min(W-904,Max(208,advice.Length*14+99));
            ui.Box(C-w*.5f,770,w,70,Alpha(Night,.94f),21,4);
            ui.Mid(advice,C,802,29,Sun,Face.Sport,w);
        }
        void WinterNotice(){
            var snow=frame.snow;
            if(snow==null || !frame.Playing)return;
            bool aiming=snow.Flying(frame.Tick);
            bool landed=snow.Patch(frame.Tick) && frame.Tick-snow.at-snow.flight<56;
            bool chai=frame.Boosted && snow.hot-frame.Tick>135;
            if(!aiming && !landed && !chai)return;
            string who=NameOf(snow.target);
            string text;
            if(aiming)text=Seat==snow.target?"SNOW!  MOVE OR GUARD":"SNOWBALL ON "+who;
            else if(landed)text=snow.hit switch{
                1=>who+" LOST STAMINA",2=>who+" DODGED",
                4=>"CHAI MELTED THE SNOW",_=>who+" IS SAFE"
            };
            else text="3 CHEERS!  WIDER CHAI";
            bool hot=!aiming && (!landed || snow.hit==4);
            var accent=hot?Gold:aiming && snow.target==Seat?Sun:Frost;
            // Reserve the space above the fighters for the ball and hit labels.
            float y=Fan?679:694;
            ui.Box(C-237,y-30,474,61,Alpha(Night,.94f),19,4);
            ui.Icon(hot?"Flame":"Frost",C-197,y,40,accent);
            ui.Mid(text,C+21,y,29,accent,Face.Sport,393);
        }
        void Match(){
            if(frame==null)return;
            if(!Result){
                Score();
                if(frame.phase==1){
                    int count=Clamp(CeilToInt(frame.ms/1000f),1,3);
                    ui.Dot(C,332,152,Alpha(Deep,.91f));
                    ui.Dot(C,332,151+9*Repeat(frame.ms/1000f,1),Gold,5);
                    ui.Mid(numbers[count],C,322,106,Paper,Face.Title,199);
                    ui.Box(C-407,685,814,104,Night,26,9);
                    ui.Mid(NameOf(0),C-205,731,59,ColorOf(0),Face.Title);
                    ui.Mid("VS",C,731,41,Gold,Face.Round);
                    ui.Mid(NameOf(1),C+205,731,59,ColorOf(1),Face.Title);
                    ui.Box(C-153,656,306,51,Gold,13,3);
                    ui.Mid("BOUT   "+frame.round,C,680,26,Night,Face.Sport,305);
                }else if(frame.phase==2){
                    Popup(0);Popup(1);
                    if(Fan)Ringside();else {Pad();Coach();}
                    WinterNotice();
                }
            }else Results();
            if(Placed && !table.Tracking && !Result)TrackingLost();
            if(!Solo && link!=null && (!link.Connected || frame!=null && frame.paused!=0)){
                ui.Box(C-501,295,1002,225,Alpha(Night,.97f),31);
                ui.Mid("TIME OUT",C,358,56,Gold,Face.Title,944);
                ui.Mid(!link.Connected?"Reconnecting to your seat…":"Waiting for "+NameOf(frame.paused-1)+"   /   "+frame.grace+" seconds",C,452,34,Paper,Face.Bold,960);
            }
        }
        void Results(){
            bool tied=frame.winner==3;
            string why=frame.walk?"FORFEIT":tied?"DRAW":frame.Extra?"SUDDEN DEATH":
                frame.Side(0).Health<=0 || frame.Side(1).Health<=0?"KNOCKOUT":"ON POINTS";
            if(elapsed<1.28f){
                float p=Grow(elapsed*4);
                ui.Box(C-293*p,279,586*p,149,Alpha(Deep,.95f),35,12);
                ui.Mid(why,C,341,Max(1,RoundToInt(75*p)),Sun,Face.Title,659);
                return;
            }
            float x=Max(66,W*.053f),w=Min(562,W*.35f);
            if(!Placed)LeftShade(x+w+134);
            else ui.Box(x-36,49,w+83,798,Alpha(Night,.944f),35);
            ui.Opacity=Clamp01((elapsed-1.28f)*4);
            ui.Y=41*(1-Grow((elapsed-1.28f)*3.42f));
            ui.Icon("Cup",x+41,128,78,Sun);
            ui.Label("BOUT "+frame.round+"   /   "+why,x+102,127,w-105,29,Gold,Face.Sport);
            ui.Label(tied?"A DRAW":NameOf(frame.winner-1)+" WINS",x,229,w,77,Paper,Face.Title);
            string line=tied?"Still standing. Settle it in the next one.":frame.winner==1+Seat?"The cup is yours!":Fan?"The crowd has its champion.":"Shake off the snow. Go again.";
            ui.Label(line,x,301,w,29,Dull,Face.Copy);
            ui.Box(x,349,w,2,Line);
            ui.Label("FIGHTER",x,392,222,23,Frost);
            ui.Label("HITS",x+w-268,392,85,23,Frost,Face.Bold,Align.Right);
            ui.Label("DAMAGE",x+w-157,392,155,23,Frost,Face.Bold,Align.Right);
            for(int i=0;i<2;i++){
                var p=frame.Side(i);float y=452+i*57;
                ui.Label(NameOf(i),x,y,232,35,ColorOf(i),Face.Sport);
                ui.Label(p.Hits.ToString(),x+w-268,y,85,33,White,Face.Bold,Align.Right);
                ui.Label(p.Total.ToString(),x+w-157,y,155,33,White,Face.Bold,Align.Right);
            }
            ui.Box(x,559,w,2,Line);
            bool vote=!Solo && (frame.again & (1<<Seat))!=0;
            bool available=Solo || !frame.walk && frame.online==3 && link.Connected;
            bool leave=false,replay=false;
            if(Fan){
                ui.Mid(frame.walk?"FINAL SCORE":"WAITING FOR REMATCH",x+w*.5f,650,29,Frost,Face.Sport,w);
            }else{
                string cta=!available?"MATCH ENDED":vote?"VOTE SENT":(frame.again!=0?"ACCEPT REMATCH":"REMATCH");
                replay=ui.Button(x,595,w,93,cta,"Again",Dye.Sun,!vote && available,36,true);
            }
            leave=ui.Button(x,716,w,85,"MAIN MENU","Door",Dye.Ink,true,32,true);
            ui.Y=0;ui.Opacity=1;
            if(!Solo && ui.Tile("Cedar",W-76,81))Open(Sheet.Policy);
            if(leave)Home();
            else if(replay){
                if(Solo)PracticeRound(frame.round+1);else link.Again();
            }
        }
    }
}
