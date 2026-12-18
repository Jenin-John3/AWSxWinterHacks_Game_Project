using UnityEngine;
using static UnityEngine.Mathf;
using static Brrcade.Paint;

namespace Brrcade
{
    public sealed partial class BrrcadeGame
    {
        static readonly string[] dots={"","·","··","···"};
        void Connecting(){
            ui.Cover(Alpha(Night,.92f));
            ui.Icon("Lock",C,275,115,Gold);
            ui.Mid((Remote?"JOINING ARENA":"OPENING ARENA")+dots[(int)(clock*3)%4],C,408,68,Paper,Face.Title,960);
            ui.Mid(Remote?"Checking the room code and your seat.":"Creating a private room for your crew.",C,500,31,Frost,Face.Copy,1100);
            if(ui.Button(C-175,607,350,87,"CANCEL","Close",Dye.Ink)){
                Release();Go(Remote?Page.Invite:Page.Pick);
            }
        }
        void Failed(){
            ui.Cover(Alpha(Night,.95f));
            ui.Icon("Frost",C,265,124,Sky);
            ui.Mid("CAN'T OPEN THE ROOM",C,406,67,Paper,Face.Title,1160);
            ui.Mid(issue,C,500,30,Dull,Face.Copy,1380);
            if(ui.Button(C-462,615,397,94,"MAIN MENU","Door",Dye.Ink))Home();
            if(ui.Button(C-35,615,493,94,Remote?"ENTER CODE":"CREATE AGAIN","Again"))
                Go(Remote?Page.Invite:Page.Pick);
        }
        void Lobby(){
            if(frame==null || link==null)return;
            float x=Placed?54:Max(52,W*.041f);
            float w=Min(552,W*.348f);
            if(Placed){
                ui.Box(x-25,26,w+58,801,Alpha(Night,.931f),35);
            }else LeftShade(x+w+156);
            if(ui.Tile("Back",x+36,91,72))Open(Sheet.Leave);
            ui.Label("PRIVATE ARENA",x+105,90,w-108,47,Paper,Face.Title);
            ui.Label("SHARE THIS ROOM CODE",x,192,w,25,Dull,Face.Bold);
            ui.Box(x,224,w,118,Deep,23);
            ui.Box(x,224,w,118,Line,23,0,2);
            if(ui.Press(x,224,w,118,out bool held)){
                GUIUtility.systemCopyBuffer=code;Tip("Room code copied");
            }
            ui.Label(code,x+27,280,w-132,67,held?White:Sun,Face.Sport);
            ui.Label("COPY",x+w-136,282,112,24,Sky,Face.Sport,Align.Right);
            for(int i=0;i<2;i++){
                bool ready=(frame.ready&(1<<i))!=0,online=(frame.online&(1<<i))!=0;
                float y=410+i*78;
                ui.Dot(x+14,y,21,ColorOf(i));
                ui.Label(NameOf(i)+(Seat==i?"   /   YOU":""),x+46,y,w*.64f,31,Paper,Face.Sport);
                ui.Label(!online?"Waiting":ready?"Ready":"Setting up",x+w*.60f,y,w*.39f,27,online && ready?Mint:Dull,Face.Bold,Align.Right);
            }
            ui.Box(x,540,w,2,Line);
            ui.Icon("Eye",x+21,595,42,Frost);
            ui.Label(frame.fans+(frame.fans==1?" spectator":" spectators"),x+59,594,w-134,27,Frost,Face.Copy);
            if(ui.Button(x+w-242,562,242,62,"CEDAR","Cedar",Dye.Ink,true,23))Open(Sheet.Policy);
            bool can=frame.ready==3 && frame.online==3 && link.Connected;
            if(mode==Role.Host){
                if(ui.Button(x,669,w,99,can?"START MATCH":"WAIT FOR RIVAL","Play",Dye.Sun,can,37,true))link.Start();
            }else {
                ui.Box(x,669,w,96,Dark,20);
                ui.Mid(Fan?"IN THE STANDS":"WAITING FOR HOST",x+w*.5f,716,36,Sun,Face.Sport,w);
            }
            if(Placed){
                ui.Box(W-468,40,422,73,Alpha(Deep,.89f),23);
                ui.Icon("Lock",W-420,76,37,Mint);
                ui.Label("Ring locked",W-375,75,198,27,Paper);
                if(ui.Press(W-225,40,180,74,out _))Realign();
                ui.Label("Realign",W-224,75,156,25,Gold,Face.Bold,Align.Right);
                if(!table.Tracking)TrackingLost();
            }else{
                string tip=Fan?"Cheer when the match starts.":"Share the code only with friends.";
                ui.Box(W*.709f-272,784,544,68,Alpha(Night,.91f),22);
                ui.Mid(tip,W*.709f,816,27,Dull,Face.Bold,505);
            }
        }
        void Realign(){
            if(Solo && Live){realigning=true;ChooseAR();return;}
            if(link!=null){realigning=true;ChooseAR();}
        }
        void Pin(Vector3 world,string text){
            Vector3 p=table.Eye.WorldToScreenPoint(world);
            if(p.z<=0)return;
            Vector2 pos=new Vector2(p.x-input.Area.xMin,input.Area.yMax-p.y)/input.Scale;
            if(pos.x<26 || pos.x>W-26 || pos.y<132 || pos.y>707)return;
            ui.Dot(pos.x,pos.y,30,Dark);
            ui.Dot(pos.x,pos.y,18,Sun);
            ui.Box(pos.x-32,pos.y-84,64,61,Night,24);
            ui.Box(pos.x-32,pos.y-84,64,61,Gold,24,0,3);
            ui.Mid(text,pos.x,pos.y-55,32,Paper,Face.Sport,64);
        }
        void Place(){
            var step=table.Step;
            bool waiting=step==Placement.Starting || step==Placement.Problem;
            if(waiting){
                ui.Cover(Alpha(Night,.956f));
                ui.Icon("Camera",C,244,131,Gold);
                ui.Mid(step==Placement.Starting?"STARTING CAMERA":"CAMERA UNAVAILABLE",C,383,63,Paper,Face.Title,1110);
                ui.Mid(table.Guidance,C,477,28,Frost,Face.Copy,1430);
                if(ui.Button(C-444,598,401,97,"GO BACK","Back",Dye.Ink))Back();
                if(ui.Button(C-13,598,457,97,"USE 3D","Orbit"))Enter(false);
                return;
            }
            bool adjust=step==Placement.Adjust,review=step==Placement.Review;
            bool marks=step==Placement.PointA || step==Placement.PointB;
            bool locked=step==Placement.Anchoring;
            if(ui.Tile("Back",78,80)) {
                if(step==Placement.PointB || review || step==Placement.PointA && !table.IsGuest)table.BackOne();
                else Back();
                return;
            }
            if(ui.Button(W-249,45,204,72,"USE 3D","Orbit",Dye.Ink,true,25)){
                Enter(false);return;
            }
            float top=Min(960,W-577);
            ui.Box(C-top*.5f,40,top,91,Alpha(Deep,.935f),29);
            ui.Mid(table.Guidance,C,83,31,Paper,Face.Bold,top-38);
            if(!table.Ready || step==Placement.Scan || marks){
                Color target=table.HasPlane?Mint:Paper;
                ui.Dot(C,427,73,Alpha(Night,.45f),7);
                ui.Dot(C,427,72,target,3);ui.Dot(C,427,11,target);
            }
            if(table.Ready && (step==Placement.PointB || review && table.Pairs))Pin(table.A,"A");
            if(table.Ready && review && table.Pairs)Pin(table.B,"B");
            if(marks || step==Placement.Scan || locked){
                string line=marks?(table.IsGuest?"Use the same two points as the host.":"Choose two clear details, like two corners of a mat."):
                    locked?"Keep the ring in view.":"Check that the surface is clear. Scan slowly from two angles.";
                ui.Box(C-509,745,1018,96,Alpha(Deep,.91f),27);
                ui.Mid(line,C,790,30,Frost,Face.Bold,952);
            }
            if(adjust || review){
                if(ui.Tile("Again",81,793,82))table.ResetPoints();
                float w=adjust && !table.IsGuest?535:268;
                ui.Box(158,747,w,91,Alpha(Night,.92f),23);
                ui.Label(RoundToInt(table.Width*100)+" cm",188,791,193,38,Paper,Face.Sport);
                if(adjust && !table.IsGuest){
                    if(ui.Tile("Minus",408,792,73))table.TransformPreview(.90f,0);
                    if(ui.Tile("Plus",500,792,73))table.TransformPreview(1.1f,0);
                    if(ui.Tile("Orbit",604,792,73))table.TransformPreview(1,15);
                }
                bool pair=mode==Role.Host && !realigning && adjust;
                if(ui.Button(W-516,740,463,102,pair?"MARK TWO POINTS":"LOCK RING",pair?"Arrow":"Lock",Dye.Sun,table.Ready,36))
                    table.Confirm();
            }
            if(!table.Ready || locked || review)return;
            int n=input.Fingers(new Rect(10,146,W-20,575),out var a,out _,out float factor,out float turn);
            if(n==2 && adjust)table.TransformPreview(factor,turn);
            if(n==1 && a.began)table.Tap(input.ToScreen(a.at));
            else if(n==1 && a.delta.sqrMagnitude>.4f && adjust)table.Tap(input.ToScreen(a.at),true);
        }
        void TrackingLost(){
            ui.Box(C-552,339,1104,180,Alpha(Night,.95f),28);
            ui.Mid(table.Guidance,C,400,34,Paper,Face.Bold,1050);
            ui.Mid(Solo?"Practice is paused.":"The room is still live.",C,467,27,Frost,Face.Copy,1050);
            if(table.LongLoss){
                if(ui.Button(C-413,553,389,89,"USE 3D","Orbit")){table.End();court.Reset();}
                if((Solo || page==Page.Lobby) && ui.Button(C+19,553,389,89,"RESCAN","Camera",Dye.Ice))Realign();
            }
        }
    }
}
