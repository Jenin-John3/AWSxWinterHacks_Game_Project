using UnityEngine;
using static UnityEngine.Mathf;
using static Brrcade.Paint;

namespace Brrcade
{
    public sealed partial class BrrcadeGame
    {
        int gear,previousWeapon=1,priorChoice;
        bool editing,warmup=true;
        bool Mismatch=>frame!=null && frame.ready==3 && !frame.Agreed;
        int RivalStyle=>frame==null || Seat>1?0:frame.Gear(1-Seat);
        int PreviewHero=>mode==Role.Guest?First^1:hero;
        void ChooseGear(int value){
            if(value==gear)return;
            gear=value;
            if(gear>0)previousWeapon=gear;
            spin=0;sound.Play(Cue.Pop);
        }
        void EditGear(){
            if(Fan || link==null || !link.Connected || frame==null || frame.phase!=0)return;
            priorChoice=gear;editing=true;link.Edit();Go(Page.Style);
        }
        void CloseGear(bool save){
            if(!editing){
                if(save)Go(Page.View);
                else if(Remote){Release();Go(Page.Invite);}
                else Go(Page.Pick);
                return;
            }
            if(!save)gear=priorChoice;
            editing=false;link.Ready(gear);Go(Page.Lobby);
        }
        void FightStyle(){
            float w=Min(672,W*.411f),x=Max(44,W*.041f);
            if(Placed)ui.Box(x-33,18,w+65,856,Alpha(Night,.95f),36);
            else LeftShade(w+x+137);
            Top("CHOOSE YOUR FIGHT");
            if(page!=Page.Style)return;
            bool weapons=gear>0;
            bool paired=!Solo && frame!=null && (frame.ready&(1<<(1-Seat)))!=0;
            string hint=Solo?"PRACTICE   /   "+NameOf(0):
                paired?(Seat==1?"HOST":"RIVAL")+" PICKED   /   "+(RivalStyle==0?"FISTS":"WEAPONS   •   "+Gear.Names[RivalStyle]):
                "BOTH PLAYERS CHOOSE THE SAME MODE";
            ui.Label(hint,x,160,w,29,paired?Sky:Frost,Face.Sport);
            float half=(w-20)*.5f;
            if(ui.Button(x,204,half,93,"FISTS","Punch",weapons?Dye.Ink:Dye.Sun,true,36))ChooseGear(0);
            if(ui.Button(x+half+20,204,half,93,"WEAPONS","Katana",weapons?Dye.Sun:Dye.Ink,true,35))ChooseGear(previousWeapon);
            if(weapons){
                float card=(w-30)/3;
                for(int i=1;i<=3;i++){
                    float left=x+(i-1)*(card+15);
                    bool active=gear==i;
                    bool tap=ui.Press(left,336,card,145,out bool held);
                    float y=336+(held?4:0);
                    ui.Box(left,y,card,145,active?Blue:Dark,24);
                    ui.Box(left,y,card,145,active?Sky:Line,24,0,active?4:2);
                    ui.Icon(Gear.Icons[i],left+card*.5f,y+51,73,active?Paper:Frost);
                    if(active)ui.Icon("Check",left+card-28,y+26,27,Mint);
                    ui.Mid(Gear.Names[i],left+card*.5f,y+114,31,Paper,Face.Sport,card-10);
                    if(tap)ChooseGear(i);
                }
            }else{
                ui.Box(x,337,w,145,Dark,24);
                ui.Icon("Punch",x+63,410,71,Gold);
                ui.Label("PUNCH  •  PUNCH  •  KICK",x+124,389,w-144,34,Paper,Face.Sport);
                ui.Label("Land both punches, then kick to topple.",x+124,436,w-145,25,Frost,Face.Copy);
            }
            ui.Label(Gear.Benefit[gear],x,530,w,33,Paper,Face.Round);
            ui.Label(Gear.Tradeoff[gear],x,580,w,28,Dull,Face.Copy);
            if(Solo){
                ui.Label("RIVAL",x,663,97,28,Frost,Face.Sport);
                float k=(w-127)*.5f;
                if(ui.Button(x+108,627,k,69,"WARM-UP",warmup?"Check":null,warmup?Dye.Ice:Dye.Ink,true,26))warmup=true;
                if(ui.Button(x+127+k,627,k,69,"STANDARD",!warmup?"Check":null,warmup?Dye.Ink:Dye.Ice,true,26))warmup=false;
            }else{
                bool different=paired && (RivalStyle>0)!=weapons;
                ui.Label(different?"Your modes differ. Both can change in the lobby.":weapons?
                    "Pick any weapon. You can still grapple and slam.":"Both players can punch, kick, grapple and slam.",x,661,w,26,different?Gold:Mint,Face.Bold);
            }
            if(ui.Button(x,735,w,106,editing?"CONFIRM":Remote?"CONFIRM & CHOOSE VIEW":"CHOOSE VIEW",
                editing?"Check":"Play",Dye.Sun,!editing || link.Connected,39,true)){CloseGear(true);return;}
            if(!Placed){
                if(input.Fingers(new Rect(x+w+145,113,W-x-w-164,671),out var finger,out _,out _,out _)>0)spin-=finger.delta.x*.32f;
                float center=W*.707f;
                ui.Box(center-154,795,308,64,Alpha(Night,.896f),23);
                ui.Mid(NameOf(Seat),center,825,32,ColorOf(Seat),Face.Sport,265);
            }
        }
    }
}
