using UnityEngine;
using static UnityEngine.Mathf;
using static Brrcade.Paint;

namespace Brrcade
{
    public sealed partial class BrrcadeGame
    {
        void Panel(){
            ui.Cover(Alpha(Deep,.76f));
            float panel=sheet==Sheet.Help || sheet==Sheet.About || sheet==Sheet.Policy?1200:944;
            float x=C-panel*.5f;
            ui.Y=18*(1-Grow((Now-menuSince)*5));
            ui.Box(x+4,76,panel,776,Deep,38);
            ui.Box(x,61,panel,776,Dark,38);
            ui.Box(x,61,panel,776,Line,38,0,3);
            if(ui.Tile("Close",x+panel-70,131,74)){Back();ui.Y=0;return;}
            float a=x+61,w=panel-122;
            switch(sheet){
                case Sheet.Options:
                    ui.Label("SETTINGS",a,130,w,58,Paper,Face.Title);
                    if(Toggle(a,246,w,"Music",!shy)){shy=!shy;Save("quiet",shy);Settings();}
                    if(Toggle(a,354,w,"Sound effects",!silent)){silent=!silent;Save("muted",silent);Settings();}
                    if(Toggle(a,462,w,"Haptics",!quiet)){quiet=!quiet;Save("noRumble",quiet);Settings();}
                    if(Toggle(a,570,w,"Frame rate",!economy,"60 FPS","30 FPS")){economy=!economy;Save("eco",economy);Settings();}
                    if(ui.Button(a,685,w*.46f,89,"HOW TO PLAY","Help",Dye.Ice,true,30))Open(Sheet.Help);
                    if(ui.Button(a+w*.49f,685,w*.51f,89,"CREDITS & PRIVACY","Badge",Dye.Ink,true,28))Open(Sheet.About);
                    break;
                case Sheet.Help:Guide(a,w);break;
                case Sheet.About:About(a,w);break;
                case Sheet.Policy:Decisions(a,w);break;
                case Sheet.Break:
                    ui.Label(Solo?"TIME OUT":Fan?"RINGSIDE":"MATCH MENU",a,132,w,57,Paper,Face.Title);
                    ui.Label(Solo?"Practice is paused.":"The match continues while this menu is open.",a,215,w,29,Dull,Face.Copy);
                    if(ui.Button(a,278,w,95,Solo?"RESUME PRACTICE":"BACK TO MATCH","Play",Dye.Sun,true,38,true))Close();
                    if(ui.Button(a,407,w*.48f,91,"HOW TO PLAY","Help",Dye.Ice,true,30))Open(Sheet.Help);
                    if(Placed){
                        if(ui.Button(a+w*.52f,407,w*.48f,91,"ADJUST RING","Orbit",Dye.Ice,table.Tracking,28))Open(Sheet.Align);
                    }else if(ui.Button(a+w*.52f,407,w*.48f,91,silent?"SOUND ON":"MUTE SFX",silent?"Sound":"Mute",Dye.Ink,true,29)){
                        silent=!silent;Save("muted",silent);Settings();
                    }
                    if(Placed){
                        if(ui.Button(a,534,w*.48f,91,"USE 3D","Orbit",Dye.Ice,true,29)){table.End();court.Reset();Close();}
                    }else {
                        if(ui.Button(a,534,w*.48f,91,"RESET VIEW","Again",Dye.Ice,true,29)){court.Reset();Close();}
                    }
                    if(Solo){
                        if(ui.Button(a+w*.52f,534,w*.48f,91,Placed?"RESCAN":"RESTART",Placed?"Camera":"Again",Dye.Ink,true,30)){
                            if(Placed)Realign();else PracticeRound(frame.round+1);
                        }
                    }else if(ui.Button(a+w*.52f,534,w*.48f,91,"CEDAR LOG","Cedar",Dye.Ink,true,29))Open(Sheet.Policy);
                    if(ui.Button(a,666,w,94,"LEAVE ARENA","Door",Dye.Fire,true,34,true))Open(Sheet.Leave);
                    break;
                case Sheet.Leave:
                    ui.Label("LEAVE ARENA?",a,132,w,56,Paper,Face.Title);
                    ui.Icon("Door",C,312,158,Gold);
                    ui.Mid(Solo?"This ends your practice bout.":Fan?"You can return using the room code.":
                        Result?"Leaving ends your chance to rematch.":page==Page.Lobby?
                        (Seat==0?"Everyone will be disconnected.":"Your seat will become available."):"Leaving now forfeits the bout.",C,465,31,Paper,Face.Bold,w);
                    if(ui.Button(a,560,w,92,"STAY","Play",Dye.Sun,true,34,true))Close();
                    if(ui.Button(a,683,w,86,"LEAVE","Door",Dye.Ink,true,30,true))Home();
                    break;
            }
            ui.Y=0;
        }
        bool Toggle(float x,float y,float width,string label,bool value,string on="ON",string off="OFF"){
            bool tapped=ui.Press(x,y-45,width,93,out bool held);
            ui.Label(label,x,y,width-280,34,Paper);
            ui.Box(x+width-218,y-36,218,72,held?White:value?Mint:Card,32);
            ui.Dot(x+width-(value?43:175),y,48,value?Dark:Frost);
            ui.Mid(value?on:off,x+width-(value?135:83),y,26,value?Dark:Paper,Face.Sport,141);
            ui.Box(x,y+55,width,2,Line);
            return tapped;
        }
        void HelpRow(float x,float y,float w,string icon,string title,string text,Color color){
            ui.Box(x,y-53,107,109,Card,30);
            ui.Icon(icon,x+53,y+1,65,color);
            ui.Label(title,x+145,y-26,w-145,35,color,Face.Sport);
            ui.Label(text,x+146,y+24,w-146,27,Paper,Face.Copy);
        }
        void Guide(float x,float w){
            ui.Label(lesson==0?"FIRST BOUT":lesson==1?"THROWS & FINISHERS":lesson==2?"PLAY THE WINTER":lesson==3?"SHARE A TABLE":lesson==4?"PICK A WEAPON":"DEFEND & COUNTER",x,137,w,54,Paper,Face.Title);
            switch(lesson){
                case 0:
                    HelpRow(x,281,w,"Play","MOVE AND DASH","Drag to move. Flick twice in one direction to dash for 12 stamina.",Sky);
                    HelpRow(x,439,w,"Punch","MIX YOUR STRIKES","Two quick hits, then a heavy one. Repeats cost extra stamina.",Gold);
                    HelpRow(x,597,w,"Cup","WIN IN 75 SECONDS","Knock them out or lead on health. A tie adds 10 seconds.",Mint);
                    break;
                case 1:
                    HelpRow(x,281,w,"Grab","GET CLOSE","Grapple beats guard. Tap grapple early to escape a hold.",Sky);
                    HelpRow(x,439,w,"Kick","SEND THEM FLYING","After a grab, tap Throw or spend more stamina on Slam.",Gold);
                    HelpRow(x,597,w,"Slam","FINISH WITH A SLAM","With 20 stamina in a hold, slam a rival at 30 health or less.",Red);
                    break;
                case 2:
                    HelpRow(x,281,w,"Flame","WARM UP","Chai restores stamina. Three cheers widen it for four seconds.",Gold);
                    HelpRow(x,439,w,"Frost","WATCH THE ICE","Blue patches reduce grip. Ice spreads in the last 15 seconds.",Sky);
                    HelpRow(x,597,w,"Cheer","THROW SNOW","Fans tap a name. Move, guard or reach chai to save stamina.",Mint);
                    break;
                case 3:
                    HelpRow(x,281,w,"Camera","SET A SAFE STAGE","Scan a clear, well-lit surface. Tap, drag, pinch and twist.",Gold);
                    HelpRow(x,439,w,"Lock","MARK A, THEN B","Mark one clear edge. Press Show A + B to guide friends.",Sky);
                    HelpRow(x,597,w,"Orbit","CHECK THE VIEW","Match the red side. Swap A / B or drag to fine-tune.",Mint);
                    break;
                case 4:
                    HelpRow(x,281,w,"Katana","KATANA   /   SLASH + CLEAVE","Fast combos. Stay close, or you will miss.",Gold);
                    HelpRow(x,439,w,"Scythe","SCYTHE   /   HOOK + SWEEP","Covers a wide arc. Leave time to recover.",Mint);
                    HelpRow(x,597,w,"Spear","SPEAR   /   JAB + THRUST","Long reach. Line it up and keep a gap for full damage.",Sky);
                    break;
                default:
                    HelpRow(x,281,w,"Lock","GUARD","Pull the stick away from your rival. Grapples beat a guard.",Sky);
                    HelpRow(x,439,w,"Punch","PARRY AND COUNTER","Guard just before impact, then tap Counter for a harder quick hit.",Gold);
                    HelpRow(x,597,w,"Play","DASH","Flick, release and flick again. You can still be hit during a dash.",Mint);
                    break;
            }
            if(lesson>0 && ui.Tile("Back",x+40,742,75))lesson--;
            for(int i=0;i<6;i++)ui.Dot(x+162+44*i,742,lesson==i?24:16,lesson==i?Sun:Line);
            if(ui.Button(x+w-394,696,394,90,lesson==5?"GOT IT":"NEXT",lesson==5?"Check":"Arrow",Dye.Sun,true,32)){
                if(lesson<5)lesson++;
                else {Save("coached",true);Close(from);}
            }
        }
        void About(float x,float w){
            ui.Label("TEAM HEISENET",x,131,w,57,Paper,Face.Title);
            ui.Label("Jenin John S   +   Monish R",x,229,w,43,Sun,Face.Round);
            ui.Label("Brrcade  /  Winter Akhada   •   Winter Hacks 2026   •   v"+Application.version,x,292,w,27,Dull,Face.Copy);
            ui.Label("PRIVACY",x,378,w,33,Sky,Face.Sport);
            ui.Label("No account. Your camera stays local. AR uses Google Play Services for AR.",x,431,w,26,Paper,Face.Copy);
            ui.Label("We send the room code, controls, cheers, throws and layout to the server.",x,477,w,26,Paper,Face.Copy);
            ui.Label("It processes your IP. Match data is temporary. Keep room codes private.",x,523,w,26,Paper,Face.Copy);
            ui.Label("MADE WITH",x,605,w,31,Sky,Face.Sport);
            ui.Label("Unity, Blender, AWS open-source Cedar and OpenAI Codex assistance.",x,652,w,26,Paper,Face.Copy);
            if(ui.Button(x,709,497,76,"PRIVACY DETAILS","Lock",Dye.Ink,true,27))
                Application.OpenURL("https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/blob/main/docs/PRIVACY.md");
            if(ui.Button(x+w-554,709,554,76,"LICENCES & CREDITS","Badge",Dye.Ice,true,27))
                Application.OpenURL("https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/blob/main/docs/CREDITS.md");
        }
        void Decisions(float x,float w){
            if(link==null || frame==null){Close();return;}
            ui.Icon("Cedar",x+36,139,75,Mint);
            ui.Label("AWS CEDAR",x+106,134,w-164,55,Paper,Face.Title);
            ui.Label("Open-source policy engine  /  v"+link.Engine+"   •   Live server decisions",x,215,w,28,Dull,Face.Copy);
            ui.Box(x,271,w,150,Deep,26);
            ui.Label(Fan?"SPECTATOR":"PLAYER "+(Seat+1),x+33,313,w-100,28,Frost,Face.Sport);
            ui.Label("Fighter control",x+33,368,w*.42f,38,Paper);
            ui.Label(link.HasControl?"ALLOW":"DENY",x+w*.43f,368,240,37,link.HasControl?Mint:Red,Face.Sport);
            ui.Label(link.ControlPolicy,x+w*.61f,368,w*.39f-42,33,Gold,Face.Bold,Align.Right);
            ui.Label("LAST ACTION ON THIS PHONE",x,476,w,27,Sky,Face.Sport);
            ui.Label(link.LastDecision==null?"Waiting for an action":(link.LastAllowed?"ALLOW    ":"DENY    ")+link.LastDecision,
                x,537,w,38,link.LastDecision==null?Paper:link.LastAllowed?Mint:Red,Face.Bold);
            ui.Box(x,590,w,2,Line);
            ui.Label("ROOM TOTALS",x,648,w,26,Dull,Face.Sport);
            ui.Label(frame.yes+" allowed   /   "+frame.no+" denied",x,705,w,34,Paper);
            if(ui.Button(x+w-370,652,370,93,"RETURN","Back",Dye.Sun,true,31))Close(from);
        }
    }
}
