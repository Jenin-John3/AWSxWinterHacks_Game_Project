using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Brrcade;
using UnityEditor;
using UnityEngine;

namespace Heisenet.Editor
{
    public static class VerifyGame
    {
        static void Require(bool ok,string message){
            if(!ok)throw new InvalidOperationException(message);
        }
        public static void Alignment()
        {
            var rng=new System.Random(27612);
            float Next(float min,float span)=>min+(float)rng.NextDouble()*span;
            for(int i=0;i<1500;i++){
                Vector3 a=new Vector3(Next(-3,6),Next(-1,2),Next(-3,6));
                Vector3 b=a+Quaternion.Euler(0,Next(-180,360),0)*Vector3.right*Next(.15f,3.8f);
                var pose=new Pose(a+new Vector3(Next(-.8f,1.6f),0,Next(-.8f,1.6f)),Quaternion.Euler(0,Next(-180,360),0));
                var origin=Quaternion.Euler(0,Next(-180,360),0);
                Vector3 translation=new Vector3(Next(-4,8),Next(-1,2),Next(-4,8));
                Vector3 Local(Vector3 pos)=>origin*pos+translation;
                var values=TableFrame.Encode(a,b,pose,Next(.24f,3.36f));
                Require(TableFrame.Pair(Local(a),Local(b),values[1],out _),"Matching point pair rejected");
                var guest=TableFrame.Resolve(Local(a),Local(b),values);
                Require((Local(pose.position)-guest.position).magnitude<.0001f,"Lost the table origin");
                Require(Vector3.Angle(origin*pose.forward,guest.forward)<.1f,"Wrong table angle");
                Quaternion eye=Quaternion.Euler(Next(5,85),Next(-180,360),Next(-32,64));
                Vector2 stick=Vector2.ClampMagnitude(new Vector2(Next(-1,2),Next(-1,2)),1);
                var hostDir=TableFrame.ToRing(stick,eye,pose.rotation);
                var guestDir=TableFrame.ToRing(stick,origin*eye,guest.rotation);
                Require((guestDir-hostDir).magnitude<.0001f,"Movement axes drifted");
            }
            Require(!TableFrame.Pair(Vector3.zero,Vector3.right*.08f,0,out _),"Short baseline");
            Require(!TableFrame.Pair(Vector3.zero,Vector3.right,.45f,out _),"Scale discrepancy");
            Require(!TableFrame.Pair(Vector3.zero,Vector3.one,0,out _),"Different heights");
            Require(TableFrame.Direction(Vector3.zero,Vector3.right*.32f,.4f,out var guided) &&
                Mathf.Abs(guided.x-.4f)<.0001f,"Missing directional assist");
            Require(!TableFrame.Direction(Vector3.zero,Vector3.right*.08f,.4f,out _),"Accepted wrong endpoint");
            Require(!TableFrame.Direction(Vector3.zero,Vector3.one,.4f,out _),"Accepted mismatched height");
            var originPose=new Pose(Vector3.zero,Quaternion.identity);
            var jitter=new Pose(.0015f*Vector3.forward,Quaternion.Euler(0,.15f,0));
            var clean=TableFrame.Steady(originPose,jitter,1/60f);
            Require(clean.position==Vector3.zero && clean.rotation==Quaternion.identity,"Tiny jitter got through");
            var drift=new Pose(.018f*Vector3.back,Quaternion.Euler(0,2,0));
            clean=TableFrame.Steady(originPose,drift,1/60f);
            Require(clean.position.z<0 && clean.position.z>-.018f,"Drift was not smoothed");
            for(int j=0;j<60;j++)clean=TableFrame.Steady(clean,drift,1/60f);
            Require((drift.position-clean.position).magnitude<.002f && Quaternion.Angle(clean.rotation,drift.rotation)<.25f,"Drift was ignored");
            var jump=new Pose(.14f*Vector3.right,Quaternion.Euler(0,17,0));
            Require(TableFrame.Steady(clean,jump,1/60f).position==jump.position,"Relocalisation lagged behind");
            var midpoint=TableFrame.Resolve(Vector3.zero,Vector3.right*.52f,new[]{.42f,.5f,.25f,0,0});
            Require(Mathf.Abs(midpoint.position.x-.26f)<.0001f,"Midpoint is biased to point A");
            Debug.Log("PASS 1500 synthetic table transforms, independent view controls, midpoint, noise and relocalisation");
            for(int i=0;i<1200;i++){
                float length=Next(.14f,.68f);
                var centre=new Vector3(Next(-1,2),Next(.1f,1.5f),Next(-1,2));
                var direction=Quaternion.Euler(0,Next(-180,360),0)*Vector3.right;
                var a=centre-direction*(.5f*length);
                var b=centre+direction*(.5f*length);
                var eye=centre+new Vector3(Next(-.27f,.54f),Next(.35f,.59f),Next(-.37f,.74f));
                var second=eye+new Vector3(Next(-.012f,.024f),Next(-.005f,.01f),Next(-.012f,.024f));
                var firstRay=new Ray(eye,a-eye);var secondRay=new Ray(second,b-second);
                Require(SurfaceFit.FromEnds(firstRay,secondRay,length,out var ra,out var rb),"Known length missed");
                Require(Vector3.Distance(ra,a)<.0001f && Vector3.Distance(rb,b)<.0001f,"Level edge inaccurate");
            }
            var mat=new Vector3(.16f,.51f,-.23f);
            var touchOrigin=new Vector3(.14f,.96f,-.58f);
            var tap=mat+Vector3.left*.12f;
            var finger=new Ray(touchOrigin,tap-touchOrigin);
            var moved=new Ray(touchOrigin,tap-touchOrigin+new Vector3(.18f,0,.09f));
            Require(SurfaceFit.Drag(finger,moved,mat,out var shift) &&
                (shift-mat-new Vector3(.18f,0,.09f)).magnitude<.0001f,"Drag snapped to fingertip");
            Require(shift.y==mat.y && SurfaceFit.Drag(moved,finger,shift,out var back) &&
                (back-mat).magnitude<.0001f,"Desk height changed during drag");
            Require(!SurfaceFit.Drag(finger,new Ray(touchOrigin,Vector3.forward),mat,out _) &&
                !SurfaceFit.Drag(new Ray(touchOrigin,Vector3.up),moved,mat,out _),"Dragged into sky");
            Debug.Log("PASS off-centre drag, fixed level, reversal and invalid ray rejection");
            var down=new Ray(Vector3.up*.46f,Vector3.down);
            Require(!SurfaceFit.FromEnds(down,down,.3f,out _,out _),"Parallel rays accepted");
            Require(!SurfaceFit.FromEnds(down,new Ray(Vector3.up,Vector3.up),.3f,out _,out _),"Ceiling edge accepted");
            Require(!SurfaceFit.FromEnds(down,new Ray(Vector3.right+Vector3.up,Vector3.left+Vector3.down),.3f,out _,out _),"Ambiguous motion accepted");
            var patch=new Vector3[72];
            for(int i=0;i<36;i++){
                patch[i]=new Vector3((i%6-2.5f)*.035f,Next(-.004f,.008f),(i/6-2.5f)*.035f);
                patch[i+36]=new Vector3(Next(-1,2),Next(-1,.84f),Next(-1,2));
            }
            Require(SurfaceFit.Patch(patch,72,down,out var level,out _) && Mathf.Abs(level.y)<.006f,"Missed a flat patch with noise");
            Require(!SurfaceFit.Patch(patch,8,down,out _,out _),"Sparse features accepted");
            for(int i=0;i<72;i++)patch[i]=new Vector3((i-36)*.004f,0,0);
            Require(!SurfaceFit.Patch(patch,72,down,out _,out _),"A single line was accepted as a surface");
            for(int i=0;i<72;i++)patch[i]=new Vector3((i%9-4)*.024f,(i/9-4)*.026f,.032f);
            Require(!SurfaceFit.Patch(patch,72,down,out _,out _),"A wall was accepted as a surface");
            Debug.Log("PASS 1200 known edges with camera translation, noisy points and rejection of lines, walls and ambiguous rays");
        }
        public static void Movement(){
            var f=new Frame{a=new float[64],round=1,phase=2};
            f.a[8]=-1.52f;f.a[32]=1.52f;f.a[12]=1;f.a[36]=-1;f.a[15]=f.a[39]=100;
            var helper=new Footwork();
            var original=(float[])f.a.Clone();
            var position=f.Side(0).Position;
            foreach(int hz in new[]{30,60,120}){
                foreach(float lag in new[]{.025f,.062f,.120f,.270f}){
                    helper.Clear();
                    for(int i=0;i<18;i++)helper.Read(0,Vector2.zero,0,(float)i/hz,lag);
                    helper.Read(0,Vector2.right,1,18f/hz,lag);
                    var first=helper.Preview(f,0,0,out var v);
                    Require(first.x>position.x+.012f && v.x>1.8f,"First frame had no local movement");
                    Require(helper.WindUp(0,out int hand)==1 && hand==1,"Input anticipation missing");
                    for(int i=19;i<40;i++){
                        helper.Read(0,Vector2.right,0,(float)i/hz,lag);
                        var preview=helper.Preview(f,0,.048f,out v);
                        Require((position-preview).magnitude<.431f && v.magnitude<4.29f,"Unbounded motion prediction");
                    }
                    Require(helper.Preview(f,0,.26f,out _)==position,"Stale network extrapolation");
                    Require(helper.Preview(f,1,0,out _)==f.Side(1).Position,"Wrong player responded");
                    f.a[16]=(int)Move.Held;
                    Require(helper.Preview(f,0,0,out _)==position,"Predicted through grapple");
                    f.a[16]=0;f.paused=1;
                    Require(helper.Preview(f,0,.01f,out _)==position,"Predicted while paused");
                    f.paused=0;
                    for(int k=0;k<64;k++)Require(original[k]==f.a[k],"Modified authoritative state");
                }
            }
            Debug.Log("PASS first-frame movement and bounded visual prediction at 30/60/120 Hz with 25/62/120/270 ms delay inputs");
        }
        public static void Native(){
            Alignment();Movement();
            var ring=new Practice();
            for(int n=0;n<48;n++){
                int seat=n%2;
                ring.Start(seat,(uint)(n+1));
                for(int tick=0;tick<5500 && ring.Current.phase!=3;tick++){
                    Frame f=ring.Current;
                    Vector3 delta=f.Side(1-seat).Position-f.Side(seat).Position;
                    Vector3 d=delta.normalized;
                    ring.Update(1f/60,new Vector2(d.x,d.z),delta.magnitude<1.5f && tick%25==0?1+(tick/25)%4:0);
                    Require(f.Valid,"Frame shape");
                    Require(delta.magnitude>=1.009f,"Collision overlap");
                }
                Require(ring.Current.winner!=0 && ring.Current.Tick<=5100,"A round must terminate");
            }
            Debug.Log("PASS 48 Unity native practice matches on both sides");
            int count=0;
            for(int gear=0;gear<=3;gear++)for(int opponent=0;opponent<=3;opponent++){
                if((gear==0)!=(opponent==0)){
                    bool rejected=false;
                    try{ring.Start(0,71,1,gear,opponent);}catch(ArgumentException){rejected=true;}
                    Require(rejected,"Mixed fist and weapon mode");
                    continue;
                }
                for(int seat=0;seat<2;seat++)for(int easy=0;easy<2;easy++){
                    ring.Start(seat,(uint)(19+count),1,gear,opponent,easy==1);
                    var f=ring.Current;
                    for(int tick=0;tick<5500 && f.phase!=3;tick++){
                        var delta=f.Side(1-seat).Position-f.Side(seat).Position;
                        var d=delta.normalized;
                        ring.Update(1f/60,new Vector2(d.x,d.z),delta.magnitude<1.6f && tick%22==0?1+(tick/22)%4:0);
                        Require(f.Valid && f.g0==gear && f.g1==opponent,"Style or frame shape");
                        Require(delta.magnitude>=1.009f,"Weapons collision overlap");
                        for(int i=0;i<2;i++){
                            var p=f.Side(i);
                            Require(p.Health>=0 && p.Health<=100 && p.Energy>=0 && p.Energy<=100,"Health or stamina");
                            if(p.Action==Move.Punch || p.Action==Move.Kick)
                                Require(Gear.Windup(f.Gear(i),p.Action==Move.Kick)<p.Duration,"Animation timing");
                        }
                    }
                    Require(f.winner!=0 && f.Tick<=5100,"Weapon match must terminate");
                    count++;
                }
            }
            Debug.Log("PASS "+count+" practice pairings, both difficulties and seats, six invalid pairings");
        }

        sealed class TestSocket:IDisposable{
            public int disposals;
            public void Dispose()=>Interlocked.Increment(ref disposals);
        }
        public static void Connections(){
            // No Unity work in the task. Do not wait on Unity's main context.
            Task.Run(async ()=>{
                var none=CancellationToken.None;
                int dials=0;
                var direct=new TestSocket();
                Task<TestSocket> Eager(CancellationToken token){
                    dials++;return Task.FromResult(direct);
                }
                Require(await SeatConnection.Open(Eager,1,none)==direct && dials==1,"unnecessary second connection");

                var never=new TaskCompletionSource<TestSocket>();
                dials=0;
                Task<TestSocket> Create(CancellationToken token){dials++;return never.Task;}
                var create=SeatConnection.Open(Create,0,none);
                await Task.Delay(20);
                Require(dials==1 && !create.IsCompleted,"room creation duplicated");
                never.SetResult(direct);Require(await create==direct,"host transport");

                var delayed=new TaskCompletionSource<TestSocket>();
                var loser=new TestSocket();
                var replacement=new TestSocket();
                bool cancelled=false;
                dials=0;
                Task<TestSocket> Stall(CancellationToken token){
                    if(++dials>1)return Task.FromResult(replacement);
                    token.Register(()=>cancelled=true);
                    return delayed.Task;
                }
                var result=await SeatConnection.Open(Stall,3,none);
                Require(result==replacement && cancelled && dials==2,"stalled connection not replaced");
                delayed.SetResult(loser);
                Require(SpinWait.SpinUntil(()=>loser.disposals>0,1000) && loser.disposals==1 &&
                    replacement.disposals==0,"late handshake ownership");

                dials=0;
                var slow=new TaskCompletionSource<TestSocket>();
                var second=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                Task<TestSocket> FailsFirst(CancellationToken token){
                    if(++dials==1)return slow.Task;
                    second.SetResult(true);
                    throw new InvalidOperationException("simulated connection loss");
                }
                var pending=SeatConnection.Open(FailsFirst,3,none);
                await second.Task;
                slow.SetResult(direct);
                Require(await pending==direct && dials==2 && direct.disposals==0,"discarded working connection");
                using var cancel=new CancellationTokenSource();
                var blocked=new TaskCompletionSource<TestSocket>();
                var abandoned=new TestSocket();
                var opening=SeatConnection.Open(_=>blocked.Task,500,cancel.Token);
                cancel.Cancel();blocked.SetResult(abandoned);
                try{await opening;Require(false,"cancelled handshake won");}catch(OperationCanceledException){}
                Require(abandoned.disposals==1,"cancelled handshake leaked");

                using var expired=new CancellationTokenSource();
                dials=0;
                async Task<TestSocket> Offline(CancellationToken token){
                    if(++dials==2)expired.CancelAfter(10);
                    await Task.Delay(500,token);
                    return direct;
                }
                try{await SeatConnection.Open(Offline,3,expired.Token);Require(false,"deadline ignored");}
                catch(OperationCanceledException){}
                Require(dials==2 && direct.disposals==0,"timeout path");
            }).GetAwaiter().GetResult();
            Debug.Log("PASS direct, single host, stalled, late, failed, cancelled and offline connection cases");
        }
        public static void Network()
        {
            Connections();
            Native();
            var opened=Time.realtimeSinceStartup;
            var clients=new List<MatchLink>();
            MatchLink Open(int seat,string id){
                var member=new MatchLink(seat,1,id,new[]{.52f,.49f,.22f,.02f,31f},seat==0?Gear.Scythe:0);
                clients.Add(member);return member;
            }
            void Wait(Func<bool> until,string note,float timeout=12){
                var start=Time.realtimeSinceStartup;
                while(!until()){
                    foreach(var c in clients){
                        c.Pump();
                        Require(c.Error==null,note+" / "+c.Error);
                    }
                    Require(Time.realtimeSinceStartup-start<timeout,"Timeout / "+note);
                    Thread.Sleep(15);
                }
                Debug.Log("PASS Unity socket / "+note);
            }
            try{
                var host=Open(0,"");
                Wait(()=>host.Connected && host.State!=null,"host");
                var second=Open(1,host.Code);var fan=Open(2,host.Code);
                Wait(()=>second.Connected && fan.Connected && second.State!=null && fan.State!=null,"player and audience");
                Require(host.HasControl && second.HasControl && !fan.HasControl,"Cedar role mismatch");
                Require(fan.Layout[4]==31 && second.Layout[0]==.52f,"alignment mismatch");
                second.Dispose();clients.Remove(second);
                Wait(()=>host.State.online==1 && host.State.paused==0 && host.State.ready==1,
                    "intentional exit released guest seat",8);
                second=Open(1,host.Code);
                Wait(()=>second.Connected && second.State!=null && host.State.online==3,"fresh guest readmitted");
                second.Ready();Wait(()=>host.State.ready==3 && !host.State.CanStart,"disagreement");
                Require(host.State.g0==Gear.Scythe && host.State.g1==0,"Player mode consent");
                second.Edit();Wait(()=>host.State.ready==1,"player editing");
                second.Ready(Gear.Spear);Wait(()=>host.State.CanStart,"agreed");
                host.Edit();Wait(()=>second.State.ready==2,"host editing");
                host.Ready(Gear.Katana);Wait(()=>second.State.CanStart && second.State.g0==Gear.Katana,"host confirmed");
                host.Start();Wait(()=>host.State.Playing && second.State.Playing && fan.State.Playing,"bell");
                fan.Cheer();Wait(()=>host.State.cheers==1 && fan.LastAllowed,"cheer");
                second.Focus(false);Wait(()=>host.State.paused==2,"disconnection");
                second.Focus(true);Wait(()=>second.Connected && host.State.Playing && second.State.Playing,"resume");
                Require(second.State.g1==Gear.Spear && second.State.g0==Gear.Katana,"Reconnected gear mismatch");
                int last=-100;
                Wait(()=>{
                    Frame f=host.State;
                    if(f.Playing){
                        var delta=f.Side(1).Position-f.Side(0).Position;
                        Vector3 v=delta.normalized;
                        bool attack=delta.magnitude<1.36f && f.Tick-last>63;
                        if(attack)last=f.Tick;
                        host.Input(new Vector2(v.x,v.z),attack?4:0);
                        second.Input(new Vector2(-v.x,-v.z),0);
                    }
                    return host.State.phase==3 && second.State.phase==3 && fan.State.phase==3;
                },"synchronized result",96);
                Require(host.State.winner==1 && second.State.winner==1 && fan.State.winner==1,"Winner mismatch");
                Require(!host.State.walk && host.State.Side(1).Health==0,"No knockout");
                for(int i=0;i<64;i++)Require(host.State.a[i]==second.State.a[i] && host.State.a[i]==fan.State.a[i],"State mismatch");
                host.Again();second.Again();
                Wait(()=>host.State.round==2 && second.State.round==2 && fan.State.round==2,"rematch");
                Require(host.State.g0==Gear.Katana && fan.State.g1==Gear.Spear,"Rematch gear mismatch");
                Debug.Log($"PASS Unity clients, authoritative KO, Cedar {host.Engine}, elapsed {Time.realtimeSinceStartup-opened:0.00}s");
            }finally{
                foreach(var c in clients)c.Dispose();
                Thread.Sleep(250);
            }
        }
    }
}
