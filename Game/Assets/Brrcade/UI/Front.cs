using UnityEngine;
using static UnityEngine.Mathf;
using static Brrcade.Paint;

namespace Brrcade
{
    public sealed partial class BrrcadeGame
    {
        static float Grow(float v){float t=Clamp01(v)-1;return 1+2.5f*t*t*t+1.5f*t*t;}
        void Splash(){
            ui.Cover(Night);
            float p=Grow(age*2.3f);
            float width=706*Max(.04f,p);
            ui.Pic("Wordmark",C-width*.5f,408-width*.106f,width,width*.212f);
            ui.Opacity=Clamp01((age-.26f)*4);
            ui.Mid("A   T E A M   H E I S E N E T   G A M E",C,545,23,Frost,Face.Bold,700);
            ui.Opacity=Clamp01((age-.98f)*2.87f);
            ui.Cover(Night);ui.Opacity=1;
        }
        void LeftShade(float w){
            ui.Box(-W,-900,W+w-92,2700,Alpha(Night,.945f),0,145);
            ui.Box(w-85,-60,8,1020,Alpha(Sky,.53f),0,55);
            ui.Box(w-59,-60,4,1020,Alpha(Dark,.72f),0,55);
            ui.Box(w-28,63,9,99,Gold,0,6);
            ui.Box(w-43,182,9,43,Red,0,2);
        }
        void Top(string title,string sub=null){
            if(ui.Tile("Back",77,74,76))Back();
            ui.Label(title,145,sub==null?74:58,1100,53,Paper,Face.Title);
            if(sub!=null)ui.Label(sub,148,107,1200,25,Dull,Face.Copy);
        }
        void Banner(string text,Color color,float y){
            float w=Min(W-62,Max(412,116+text.Length*15));
            ui.Box(C-w*.5f,y-34,w,68,Alpha(Deep,.96f),22);
            ui.Box(C-w*.5f,y-34,w,68,Alpha(color,.53f),22,0,2);
            ui.Mid(text,C,y,27,color,Face.Bold,w-32);
        }
        void Front(){
            float w=Min(605,W*.371f);
            float x=Max(48,W*.042f);
            LeftShade(w+x+125);
            ui.Pic("Wordmark",x-3,38,237,50);
            if(ui.Tile("Help",W-164,73))Open(Sheet.Help);
            if(ui.Tile("Settings",W-69,73))Open(Sheet.Options);
            float p=Grow(age*2.68f);
            float tw=1.096f*w*(.90f+.10f*p);
            ui.Pic("Title",x+(w-tw)*.5f-6,248-tw*.251f,tw,tw*.502f);
            ui.Y=26*(1-Grow((age-.04f)*3.3f));
            if(ui.Button(x,419,w,103,"CREATE ARENA","Create",Dye.Sun,true,44,true))Select(Role.Host);
            if(ui.Button(x,546,w,94,"JOIN MATCH","Play",Dye.Ice,true,39,true))Select(Role.Guest);
            float half=(w-20)*.5f;
            if(ui.Button(x,668,half,88,"SPECTATE","Eye",Dye.Ink,true,30))Select(Role.Fan);
            if(ui.Button(x+half+20,668,half,88,"PRACTISE","Practice",Dye.Ink,true,30))Select(Role.Practice);
            ui.Y=0;
            if(ui.Press(x,791,w,86,out _))Open(Sheet.About);
            ui.Icon("Badge",x+17,832,38,White);
            ui.Label("TEAM HEISENET",x+52,832,241,24,Paper,Face.Bold);
            ui.Label("Credits  /  Privacy",x+205,833,w-228,23,Frost,Face.Bold,Align.Right);
        }
        void Pick(){
            float x=Max(62,W*.052f),w=Min(580,W*.35f);
            LeftShade(x+w+193);
            Top(Solo?"PRACTISE":"CREATE ARENA");
            ui.Label("PICK YOUR FIGHTER",x,189,w,29,Dull,Face.Sport);
            bool mirchi=hero==0;
            Color color=mirchi?Red:Sky;
            ui.Label(mirchi?"MIRCHI":"KULLU",x-3,279,w,119,Paper,Face.Title);
            ui.Label(mirchi?"SPICE CLUB   /   RED CORNER":"ICE CLUB   /   BLUE CORNER",x+1,355,w,28,color,Face.Sport);
            ui.Label(mirchi?"Quick fists. Short fuse.":"Soft wool. Hard landings.",x,428,w,37,Paper,Face.Round);
            ui.Label(mirchi?"Wears that lucky hat even in summer.":"Has never lost a snowball fight.",x,476,w,28,Dull,Face.Copy);
            ui.Label(Solo?"Face the other fighter in an offline bout.":"Your friend gets the other fighter.",x,535,w,26,Frost,Face.Copy);
            if(ui.Button(x,603,(w-18)*.5f,80,"MIRCHI",mirchi?"Check":null,mirchi?Dye.Fire:Dye.Ink,true,31))PickHero(0);
            if(ui.Button(x+(w+18)*.5f,603,(w-18)*.5f,80,"KULLU",mirchi?null:"Check",mirchi?Dye.Ink:Dye.Ice,true,31))PickHero(1);
            if(ui.Button(x,722,w,103,"CHOOSE FIGHT","Play",Dye.Sun,true,40,true)){
                PlayerPrefs.SetInt("hero",hero);PlayerPrefs.Save();Go(Page.Style);
            }
            float center=W*.708f;
            ui.Box(center-166,797,332,60,Alpha(Night,.91f),24);
            ui.Icon("Orbit",center-122,827,39,Frost);
            ui.Label("Drag to turn",center-81,827,225,27,Paper);
            if(sheet==Sheet.None && input.Fingers(new Rect(x+w+164,110,W-x-w-180,676),out var finger,out _,out _,out _)>0)
                spin-=finger.delta.x*.32f;
        }
        void PickHero(int i){hero=i;spin=0;}
        void Invite(){
            ui.Cover(Alpha(Night,.92f));
            Top(Fan?"SPECTATE":"JOIN MATCH");
            float w=Min(1190,W-145),x=(W-w)*.5f;
            ui.Mid("ENTER THE HOST'S CODE",C,152,46,Paper,Face.Title,1100);
            for(int i=0;i<7;i++){
                float px=C+(i-3)*105;
                bool next=code.Length==i;
                ui.Box(px-44,207,88,99,Card,19);
                ui.Box(px-44,207,88,99,next?Sun:Line,19,0,next?4:2);
                if(i<code.Length)ui.Mid(code[i].ToString(),px,254,56,Paper,Face.Sport,88);
                else if(next)ui.Box(px-16,278,32,4,Gold,2);
            }
            if(ui.Tile("Clear",C+435,257,88,false,code.Length>0) || input.Erase && code.Length>0 && sheet==Sheet.None)
                code=code.Substring(0,code.Length-1);
            float key=(w-7*13)/8;
            for(int i=0;i<CodeKeys.Length;i++){
                char ch=CodeKeys[i];
                float a=x+i%8*(key+13),b=350+i/8*90;
                bool tap=ui.Press(a,b,key,77,out bool held,code.Length<7,3);
                ui.Box(a,b+3,key,77,Deep,15);
                ui.Box(a,b+(held?4:0),key,76,held?Gold:i<24?Card:Blue,15);
                ui.Box(a,b+(held?4:0),key,76,Alpha(Line,.88f),15,0,2);
                ui.Mid(ch.ToString(),a+key*.5f,b+36+(held?4:0),39,held?Night:Paper,Face.Bold,key);
                if(code.Length<7 && (tap || input.Letter==ch && sheet==Sheet.None))code+=ch;
            }
            ui.Icon(Fan?"Eye":"Lock",x+27,793,48,Frost);
            ui.Label(Fan?"Watch live and cheer.":"Codes are private. Share with friends.",x+73,792,w-559,29,Dull);
            if(ui.Button(x+w-455,738,455,101,Fan?"JOIN STANDS":"JOIN MATCH",Fan?"Eye":"Play",Dye.Sun,code.Length==7,37,true)
                || input.Enter && code.Length==7 && sheet==Sheet.None)StartRoom();
        }
        void View(){
            ui.Cover(Alpha(Night,.924f));
            Top("CHOOSE YOUR VIEW");
            float w=Min(1384,W-99),x=(W-w)*.5f;
            bool local=Remote && link?.Layout!=null && link.Layout[1]==0;
            ui.Mid(Remote?"ROOM   "+code:Solo?"OFFLINE PRACTICE":"PRIVATE MATCH",C,122,26,Sky,Face.Sport,850);
            float a=(w-34)*.5f,b=x+a+34;
            ui.Box(x,170,a,465,Dark,32);
            ui.Box(x,170,a,465,Gold,32,0,3);
            ui.Box(b,170,a,465,Dark,32);
            ui.Box(b,170,a,465,Line,32,0,2);
            ui.Icon("Camera",x+82,250,77,Gold);
            ui.Label("TABLETOP AR",x+148,248,a-175,53,Paper,Face.Title);
            ui.Icon("Orbit",b+82,250,77,Sky);
            ui.Label("3D ARENA",b+148,248,a-175,53,Paper,Face.Title);
            ui.Label("Place the ring on a real desk or floor.",x+43,331,a-65,30,Paper);
            ui.Label(local?"The host chose 3D. Place your own ring.":Solo?"Move around it to change your view.":Remote?"Tap the host’s two landmarks in order.":"Choose two landmarks for friends to tap.",x+43,380,a-63,28,Dull,Face.Copy);
            ui.Label("Camera required. Shared alignment is in beta.",x+43,443,a-62,25,Frost,Face.Copy);
            ui.Label("Fight in the mountain village.",b+43,331,a-63,30,Paper);
            ui.Label("Swipe to orbit. Pinch to zoom.",b+43,380,a-63,29,Dull,Face.Copy);
            ui.Label("No camera or AR services needed.",b+43,443,a-63,25,Frost,Face.Copy);
            if(ui.Button(x+37,501,a-74,94,"OPEN CAMERA","Camera",Dye.Sun,true,37,true))ChooseAR();
            if(ui.Button(b+37,501,a-74,94,"USE 3D","Play",Dye.Ice,true,37,true))Enter(false);
            ui.Box(C-609,660,1218,65,Alpha(Deep,.91f),22);
            ui.Icon("Lock",C-566,692,34,Mint);
            ui.Mid("Your camera is for AR only. Brrcade never records or uploads your video.",C+29,690,28,Paper,Face.Bold,1118);
            ui.Mid("This application runs on Google Play Services for AR (ARCore), which is provided by Google",C,744,25,Dull,Face.Copy,w);
            ui.Mid("and governed by the Google Privacy Policy.",C,780,25,Dull,Face.Copy,w);
            if(ui.Button(C-441,805,468,64,"GOOGLE PLAY SERVICES FOR AR",null,Dye.Plain,true,24))
                Application.OpenURL("https://play.google.com/store/apps/details?id=com.google.ar.core");
            if(ui.Button(C+56,805,390,64,"GOOGLE PRIVACY POLICY",null,Dye.Plain,true,24))
                Application.OpenURL("https://policies.google.com/privacy");
        }
    }
}
