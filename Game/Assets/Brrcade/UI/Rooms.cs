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
            bool slow=age>5 || link.Attempt>1;
            string status=slow?"Slow connection. Trying to reach the room   /   "+link.Attempt+" of 4":
                Remote?"Checking the room code and your seat.":"Creating a private room for your crew.";
            ui.Mid(status,C,500,31,Frost,Face.Copy,1100);
            if(slow && ui.Button(C-263,742,526,82,"PRACTISE OFFLINE","Practice",Dye.Ice,true,29)){
                Release();Select(Role.Practice);return;
            }
            if(ui.Button(C-175,607,350,87,"CANCEL","Close",Dye.Ink)){
                Release();Go(Remote?Page.Invite:Page.Pick);
            }
        }
        void Failed(){
            ui.Cover(Alpha(Night,.95f));
            ui.Icon("Frost",C,265,124,Sky);
            ui.Mid("CAN'T OPEN THE ROOM",C,406,67,Paper,Face.Title,1160);
            ui.Mid(issue,C,500,30,Dull,Face.Copy,1380);
            if(ui.Button(C-462,615,397,94,"MAIN MENU","Door",Dye.Ink)){Home();return;}
            if(canRetry){
                if(ui.Button(C-35,615,493,94,"TRY AGAIN","Again")){StartRoom();return;}
                if(Placed)ui.Mid("Your ring is still on the table. Try again without rescanning.",C,795,27,Frost,Face.Bold,1120);
                if(Remote && ui.Button(C-200,767,400,78,"CHANGE CODE","Back",Dye.Ice,true,28)){
                    code="";Go(Page.Invite);
                }
            }else if(ui.Button(C-35,615,493,94,Remote?"ENTER CODE":"CREATE AGAIN","Again")){
                if(Remote)code="";
                Go(Remote?Page.Invite:Page.Pick);
            }
        }
        string SeatLine(int seat,bool ready,bool online){
            if(!online)return frame.paused==seat+1?"Away  "+frame.grace+"s":"Waiting";
            return ready?Gear.Names[frame.Gear(seat)]:"Setting up";
        }
        string StartLine(bool can)=>can?"START MATCH":Mismatch?"MODES DIFFER":"WAIT FOR RIVAL";
        string WaitLine=>Fan?"IN THE STANDS":Mismatch?"MODES DIFFER":"WAITING FOR HOST";
        void Lobby(){
            if(frame==null || link==null)return;
            if(Placed){TableLobby();return;}
            float x=Max(52,W*.041f);
            float w=Min(552,W*.348f);
            LeftShade(x+w+156);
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
                ui.Label(SeatLine(i,ready,online),x+w*.60f,y,w*.39f,27,online && ready?Mint:Dull,Face.Bold,Align.Right);
            }
            ui.Box(x,540,w,2,Line);
            if(!Fan && ui.Button(x,562,w-261,62,"CHANGE",Gear.Icons[gear],Dye.Ice,link.Connected,24)){
                EditGear();return;
            }
            ui.Icon("Eye",x+21,817,39,Frost);
            ui.Label(frame.fans+(frame.fans==1?" spectator":" spectators"),x+59,817,w-85,26,Frost,Face.Copy);
            if(ui.Button(x+w-242,562,242,62,"CEDAR","Cedar",Dye.Ink,true,23))Open(Sheet.Policy);
            bool can=frame.CanStart && link.Connected && frame.g0==gear && !waitingForTable;
            if(mode==Role.Host){
                if(ui.Button(x,669,w,99,StartLine(can),"Play",Dye.Sun,can,37,true))link.Start();
            }else {
                ui.Box(x,669,w,96,Dark,20);
                ui.Mid(WaitLine,x+w*.5f,716,36,Sun,Face.Sport,w);
            }
            string tip=Fan?"Tap a name to throw snow. Cheer for chai.":Mismatch?"Both choose Fists or both choose Weapons.":"Share the code only with friends.";
            ui.Box(W*.709f-272,784,544,68,Alpha(Night,.91f),22);
            ui.Mid(tip,W*.709f,816,27,Mismatch?Gold:Dull,Face.Bold,505);
        }
        void TableLobby(){
            if(ui.Tile("Back",76,82,80))Open(Sheet.Leave);
            ui.Box(139,34,448,96,Alpha(Night,.95f),26);
            if(ui.Press(139,34,448,96,out bool held)){
                GUIUtility.systemCopyBuffer=code;Tip("Room code copied");
            }
            ui.Label("ROOM",162,81,87,24,Frost,Face.Sport);
            ui.Label(code,254,79,228,51,held?White:Sun,Face.Sport);
            ui.Label("COPY",488,81,77,23,Sky,Face.Sport,Align.Right);
            if(!Fan && ui.Button(606,40,Min(W-1197,260),80,"CHANGE",Gear.Icons[gear],Dye.Ice,link.Connected && table.Tracking,26)){
                EditGear();return;
            }
            if(table.HasGuide && ui.Button(W-573,40,301,80,table.ShowGuide?"SHOW RING":"SHOW A + B",
                "Eye",table.ShowGuide?Dye.Sun:Dye.Ink,true,30)){
                table.ShowGuide=!table.ShowGuide;
            }
            if(ui.Button(W-256,40,219,80,"REALIGN","Again",Dye.Ink,true,26)){Realign();return;}
            if(table.ShowGuide && table.Tracking){
                Pins(true);
                ui.Box(C-473,624,946,75,Alpha(Night,.94f),24);
                ui.Mid("Show your friend gold A, then blue B.   /   "+table.MeasuredCm+" cm",C,661,30,Paper,Face.Bold,904);
            }
            else if(!Fan && Mismatch && table.Tracking){
                ui.Box(C-440,624,880,75,Alpha(Night,.94f),24);
                ui.Mid("Tap Change. Both choose Fists or both choose Weapons.",C,661,29,Gold,Face.Bold,840);
            }
            ui.Box(37,749,658,110,Alpha(Night,.96f),28);
            for(int i=0;i<2;i++){
                bool ready=(frame.ready&(1<<i))!=0,online=(frame.online&(1<<i))!=0;
                float x=56+217*i;
                ui.Dot(x+16,787,20,ColorOf(i));
                ui.Label(NameOf(i)+(i==Seat?" • YOU":""),x+36,786,172,28,Paper,Face.Sport);
                ui.Label(SeatLine(i,ready,online),x+36,824,167,25,online && ready?Mint:Dull,Face.Bold);
            }
            ui.Icon("Eye",523,804,39,Sky);
            ui.Label(frame.fans+" watching",554,804,128,24,Frost,Face.Bold);
            if(ui.Button(W-730,762,228,83,"CEDAR","Cedar",Dye.Ink,true,26))Open(Sheet.Policy);
            bool can=frame.CanStart && link.Connected && frame.g0==gear && !waitingForTable && table.Tracking;
            if(mode==Role.Host){
                if(ui.Button(W-479,753,437,97,StartLine(can),"Play",Dye.Sun,can,34,true))link.Start();
            }else {
                ui.Box(W-479,755,437,98,Dark,22);
                ui.Mid(WaitLine,W-260,802,34,Sun,Face.Sport,398);
            }
            if(!table.Tracking)TrackingLost();
            else if(ui.Button(W-306,630,269,72,"ADJUST","Orbit",Dye.Ink,true,27))Open(Sheet.Align);
        }
        void AdjustView(){
            if(!Placed){Close();return;}
            ui.Box(C-545,38,1090,104,Alpha(Night,.95f),24);
            ui.Mid(table.Tracking?"Drag to line up the ring. Twist to turn.":table.Guidance,C,74,30,Paper,Face.Bold,1048);
            ui.Mid(Live && !Solo?"Only your view changes. The fight continues.":"Only your view changes.",C,115,25,Sky,Face.Copy,1035);
            if(table.Tracking && table.HasGuide)Pins(true);
            if(ui.Tile("Back",75,87,76)){table.UndoTrim();Close(from);return;}
            if(ui.Button(41,753,256,90,"RESET","Again",Dye.Ink,true,29))table.ResetTrim();
            ui.Box(C-309,747,618,98,Alpha(Night,.97f),26);
            if(ui.Tile("Minus",C-254,795,79))table.Lift(-1);
            if(ui.Tile("Plus",C+254,795,79))table.Lift(1);
            ui.Mid("HEIGHT   /   "+(table.LiftCm>0?"+":"")+table.LiftCm+" cm",C,792,32,Paper,Face.Sport,388);
            if(ui.Button(W-363,744,320,100,"DONE","Check",Dye.Sun,table.Tracking,33)){Close();return;}
            if(!table.Tracking)return;
            int n=input.Fingers(new Rect(12,154,W-24,572),out var a,out _,out _,out float turn);
            if(n==0)pinchActive=false;
            if(n==2){pinchActive=true;table.Turn(turn);}
            if(n==1 && !pinchActive && !a.began && a.delta.sqrMagnitude>.15f)
                table.Slide(input.ToScreen(a.at-a.delta),input.ToScreen(a.at));
        }
        void Realign(){
            if(Solo && Live){realigning=true;ChooseAR();return;}
            if(link!=null){
                // A realignment is just like reopening the style picker. The
                // host cannot start a new bout while a rival is lining up.
                if(!Fan && !waitingForTable){waitingForTable=true;link.Edit();}
                realigning=true;ChooseAR();
            }
        }
        void FinishAlignment(){
            realigning=false;
            if(waitingForTable && frame?.phase==0)link?.Ready(gear);
            waitingForTable=false;
            Go(frame!=null && frame.phase>0?Page.Live:Page.Lobby);
        }
        void TableReadiness(){
            if(sheet==Sheet.Align)return;
            if(Placed && table.Unstable && !waitingForTable){
                waitingForTable=true;link.Edit();
            }else if(waitingForTable && (!Placed || table.Tracking)){
                waitingForTable=false;link.Ready(gear);
            }
        }
        readonly Vector3[] tableOutline=new Vector3[24];
        void SurfaceHint(){
            int n=table.Outline(tableOutline);
            if(n<3)return;
            for(int i=0;i<n;i++){
                if(!Project(tableOutline[i],out var start))continue;
                ui.Dot(start.x,start.y,9,Alpha(Deep,.55f));
                ui.Dot(start.x,start.y,6,Mint);
                if(!Project(tableOutline[(i+1)%n],out var end))continue;
                int samples=Min(6,FloorToInt((end-start).magnitude/46));
                for(int k=1;k<samples;k++){
                    var pt=Vector2.Lerp(start,end,(float)k/samples);
                    ui.Dot(pt.x,pt.y,5,Alpha(Mint,.78f));
                }
            }
        }
        bool pinchActive;
        bool Project(Vector3 world,out Vector2 pos){
            Vector3 p=table.Eye.WorldToScreenPoint(world);
            pos=new Vector2(p.x-input.Area.xMin,input.Area.yMax-p.y)/input.Scale;
            return p.z>0 && pos.x>=36 && pos.x<=W-36 && pos.y>=143 && (pos.y<=720 || table.Measuring && pos.y<=886 && pos.x<W-386);
        }
        void Pin(Vector2 pos,string text,Color color){
            float flip=pos.y<224?1:-1;
            ui.Dot(pos.x,pos.y,33,Dark);
            ui.Dot(pos.x,pos.y,20,color);
            ui.Box(pos.x-2,pos.y+(flip>0?12:-38),4,26,color);
            ui.Box(pos.x-32,pos.y+flip*62-30,64,60,Night,24);
            ui.Box(pos.x-32,pos.y+flip*62-30,64,60,color,24,0,3);
            ui.Mid(text,pos.x,pos.y+flip*62-2,34,color,Face.Sport,64);
        }
        void Pins(bool pair){
            bool first=Project(table.GuidePoint(false),out var a);
            bool second=Project(table.GuidePoint(true),out var b) && pair;
            if(first && second){
                var n=Clamp(RoundToInt(Vector2.Distance(a,b)/26),2,47);
                for(int i=1;i<n;i++){
                    Vector2 p=Vector2.Lerp(a,b,(float)i/n);
                    ui.Dot(p.x,p.y,10,Alpha(Deep,.92f));
                    ui.Dot(p.x,p.y,6,Paper);
                }
            }
            if(first)Pin(a,"A",Gold);
            if(second)Pin(b,"B",Sky);
        }
        void DistanceArc(){
            // The host shared a distance. The guest supplies the direction by
            // choosing a real spot on this circle. No camera data leaves AR.
            int dots=Clamp(RoundToInt(PI*table.TargetLength*92),48,124);
            for(int i=0;i<dots;i++){
                float a=i*(PI*2/dots);
                var location=table.A+new Vector3(Cos(a),0,Sin(a))*table.TargetLength;
                if(!Project(location,out var d))continue;
                ui.Dot(d.x,d.y,11,Alpha(Night,.7f));
                ui.Dot(d.x,d.y,7,Sky);
            }
        }
        void EdgeOptions(){
            ui.Cover(Alpha(Night,.68f));
            ui.Box(C-502,153,1004,648,Alpha(Night,.99f),32);
            ui.Mid("USE A LEVEL EDGE",C,230,52,Paper,Face.Title,912);
            ui.Mid("Pick an edge you know the length of. Keep both ends in view.",
                C,300,28,Frost,Face.Copy,943);
            if(ui.Button(C-449,351,287,86,"A4 LONG",null,Dye.Ice,true,29))table.ChooseLength(.297f);
            if(ui.Button(C-143,351,287,86,"A4 SHORT",null,Dye.Ice,true,29))table.ChooseLength(.21f);
            if(ui.Button(C+163,351,287,86,"30 CM",null,Dye.Ice,true,29))table.ChooseLength(.30f);
            if(ui.Tile("Minus",C-204,535,85))table.ChooseLength((Round(table.EdgeLength*100)-1)/100);
            if(ui.Tile("Plus",C+204,535,85))table.ChooseLength((Round(table.EdgeLength*100)+1)/100);
            ui.Mid((table.EdgeLength*100).ToString("0.#")+" cm",C,529,52,Gold,Face.Sport,289);
            ui.Mid("An incorrect length will shift the ring.",C,614,27,Frost,Face.Copy,891);
            if(ui.Button(C-449,661,383,86,"BACK TO SCAN","Back",Dye.Ink,true,29))table.BackOne();
            else if(ui.Button(C-44,661,494,86,"MARK BOTH ENDS","Check",Dye.Sun,table.Ready,31))table.UseEdge();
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
            bool edge=table.Measuring;
            bool marks=step==Placement.PointA || step==Placement.PointB || edge;
            bool locked=step==Placement.Anchoring;
            if(ui.Tile("Back",78,80)) {
                if(step==Placement.PointB || review || table.Manual || edge || step==Placement.EdgeSize || step==Placement.PointA && !table.IsGuest)table.BackOne();
                else Back();
                return;
            }
            if(ui.Button(W-249,45,204,72,"USE 3D","Orbit",Dye.Ink,true,25)){
                Enter(false);return;
            }
            if(step==Placement.EdgeSize){EdgeOptions();return;}
            float top=Min(960,W-577);
            ui.Box(C-top*.5f,40,top,91,Alpha(Deep,.935f),29);
            Vector2 spot=default;
            bool nearby=table.NearbySpot(out var world) && Project(world,out spot);
            string guide=nearby?"Surface still in view. Tap the green spot to place.":edge && table.Ready?(table.EdgeLength*100).ToString("0.#")+" cm   /   "+table.Guidance:table.Guidance;
            ui.Mid(guide,C,83,31,Paper,Face.Bold,top-38);
            if(table.Ready && (step==Placement.Scan || step==Placement.PointA && table.IsGuest))SurfaceHint();
            if(table.Ready && step==Placement.PointB && table.IsGuest)DistanceArc();
            if(!table.Ready || step==Placement.Scan || marks){
                Color target=table.HasPlane?Mint:Paper;
                if(step==Placement.PointA && !table.IsGuest && table.HasPlane)target=Gold;
                if(step==Placement.PointB && table.HasPlane)target=table.AimMatches?Sky:Gold;
                var mid=new Vector2(input.PixelsWide*.5f-input.Area.xMin,input.Area.yMax-input.PixelsTall*.5f)/input.Scale;
                if(nearby){
                    mid=spot;target=Mint;
                    ui.Dot(mid.x,mid.y,74,Alpha(Deep,.72f));
                    ui.Dot(mid.x,mid.y,38,Mint,6);
                }
                ui.Dot(mid.x,mid.y,74,Alpha(Night,.45f),7);
                ui.Dot(mid.x,mid.y,72,target,3);ui.Dot(mid.x,mid.y,12,Night);ui.Dot(mid.x,mid.y,8,target);
                if(step==Placement.PointB && table.HasPlane){
                    ui.Box(mid.x-72,mid.y+51,144,53,Alpha(Night,.9f),18);
                    ui.Mid(table.AimCm+" cm",mid.x,mid.y+76,29,target,Face.Sport,122);
                }
            }
            if(table.Ready && (step==Placement.PointB || review && table.Pairs))Pins(review);
            if(table.FirstEnd(out var firstEnd) && Project(firstEnd,out var screen))Pin(screen,"A",Gold);
            if(marks || step==Placement.Scan || locked){
                string line=marks?(table.IsGuest?(step==Placement.PointA?"Ask the host to tap Show A + B.":"Match the same edge, in the same order."):
                    "Use two fixed corners your friend can find."):
                    locked?"Keep the ring in view.":table.Manual?"Stand beside the host and face the same way.":
                    "Green dots show the surface. Check the space is clear.";
                bool offer=table.CanMeasure && (step==Placement.Scan || step==Placement.PointA && table.IsGuest);
                bool shortcut=marks && table.IsGuest && !edge;
                if(offer && shortcut)line="Mark the host’s gold A.";
                else if(nearby)line="Check the spot is on the right surface.";
                else if(offer && !table.HasPlane)line="No green dots? Use an edge of known length.";
                else if(offer && table.Approximate)line="Check this is the table before you continue.";
                float left=shortcut && offer?665:shortcut || offer?359:50,right=locked?W-50:W-383;
                float width=Min(969,right-left-24),centre=(left+right)*.5f;
                if(!edge){
                    ui.Box(centre-width*.5f,745,width,96,Alpha(Deep,.93f),27);
                    ui.Mid(line,centre,790,29,Frost,Face.Bold,width-34);
                }
                if(shortcut && ui.Button(39,745,301,91,"PLACE BY HAND","Orbit",Dye.Ink,true,27)){
                    table.ManualPlacement();return;
                }
                if(offer && ui.Button(shortcut?354:39,745,shortcut?285:301,91,
                   shortcut?"MATCH EDGE":"USE AN EDGE","Orbit",Dye.Ice,table.Ready,27)){
                    table.UseEdge();return;
                }
                string label=marks?(step==Placement.PointA || step==Placement.EdgeA?"MARK A":"MARK B"):nearby?"USE SPOT":"PLACE HERE";
                if(!locked && ui.Button(W-366,743,321,95,label,"Check",Dye.Sun,nearby || table.AimReady,32)){
                    if(nearby)table.UseNearbySpot();else table.MarkCentre();
                    return;
                }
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
                if(review && table.IsGuest && ui.Button(451,749,276,85,"SWAP A / B","Again",Dye.Ink,table.Ready,27))table.SwapEnds();
                if(adjust && table.IsGuest && ui.Button(453,749,267,85,"FLIP SIDES","Orbit",Dye.Ink,table.Ready,27))
                    table.TransformPreview(1,180);
                bool pair=mode==Role.Host && !realigning && adjust && !table.FromEdge;
                if(ui.Button(W-516,740,463,102,pair?"MARK TWO POINTS":"LOCK RING",pair?"Arrow":"Lock",Dye.Sun,table.Ready,36))
                    table.Confirm();
            }
            if(!table.Ready || locked || review && !table.IsGuest)return;
            int n=input.Fingers(new Rect(10,143,W-20,edge?744:578),out var a,out _,out float factor,out float turn);
            if(edge && a.start.y>720 && a.start.x>W-386)return;
            if(n==0){pinchActive=false;return;}
            if(n==2){
                pinchActive=true;
                if(adjust || review)table.TransformPreview(factor,turn);
                return;
            }
            // The first or last finger of a pinch must never teleport the mat.
            if(pinchActive)return;
            if(!adjust && !review && a.began){
                if(nearby && (a.at-spot).sqrMagnitude<=50*50)table.UseNearbySpot();
                else table.Tap(input.ToScreen(a.at));
                return;
            }
            if(a.began || a.delta.sqrMagnitude<.36f || (a.at-a.start).sqrMagnitude<36)return;
            if(review)table.FineTune(input.ToScreen(a.at-a.delta),input.ToScreen(a.at));
            else if(adjust)table.DragPreview(input.ToScreen(a.at-a.delta),input.ToScreen(a.at));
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
