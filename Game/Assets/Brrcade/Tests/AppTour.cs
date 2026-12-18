#if UNITY_EDITOR_WIN || (BRRCADE_QA && UNITY_STANDALONE_WIN)
using System;
using System.IO;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Brrcade
{
    // Editor & dedicated Windows test builds only. All gameplay is driven through the same
    // menu hit tests, joystick, pad, network and referee as normal input.
    public sealed partial class BrrcadeGame
    {
        string testKind,directory,shared,seen,pending;
        float startTest,lastChange,lastAction,nextAttack;
        int testStep,lastTapTick,both,shots,moves,seenLesson=-1;
        Vector2? pendingUp;
        bool testDone,voted;
        Camera overlay;
        RenderTexture monitor;
        Texture2D frameGrab;
        void BindMonitor(){
            int width=Screen.width,height=Screen.height;
#if UNITY_EDITOR_WIN
            width=1600;height=900;
#endif
            if(testKind=="wide" || testKind=="widefan"){width=2340;height=1080;input.TestSafeArea=new Rect(87,14,2222,1052);}
            if(testKind=="tablet" || testKind=="tabletfan"){width=1200;height=900;input.TestSafeArea=new Rect(8,28,1184,864);}
            input.TestWidth=width;input.TestHeight=height;input.Begin();
            monitor=new RenderTexture(width,height,24,RenderTextureFormat.ARGB32);
            monitor.antiAliasing=2;monitor.Create();
            frameGrab=new Texture2D(monitor.width,monitor.height,TextureFormat.RGB24,false);
            overlay=new GameObject("Test interface camera").AddComponent<Camera>();
            overlay.cullingMask=1<<5;
            overlay.orthographic=true;overlay.orthographicSize=monitor.height*.5f;
            overlay.clearFlags=CameraClearFlags.Depth;
            overlay.nearClipPlane=.1f;overlay.farClipPlane=10;
            overlay.allowHDR=false;overlay.depth=9;overlay.targetTexture=monitor;
            court.Eye.targetTexture=monitor;court.Eye.cullingMask=~(1<<5);
            ui.RenderInto(overlay);
            Debug.Log("TOUR "+monitor.width+"x"+monitor.height);
        }
        void GrabFrame(){
            Canvas.ForceUpdateCanvases();
            court.Eye.targetTexture=monitor;
            court.Eye.cullingMask&=~(1<<5);
            court.Eye.Render();
            overlay.Render();
            var prior=RenderTexture.active;
            RenderTexture.active=monitor;
            frameGrab.ReadPixels(new Rect(0,0,monitor.width,monitor.height),0,0,false);
            RenderTexture.active=prior;
        }
        partial void ProbeStart(){
            testKind=Environment.GetEnvironmentVariable("BRRCADE_TOUR");
            if(string.IsNullOrEmpty(testKind))return;
            shared=Environment.GetEnvironmentVariable("BRRCADE_INSPECTION");
            if(string.IsNullOrEmpty(shared))throw new InvalidOperationException("Provide a temporary directory");
            directory=Path.Combine(shared,testKind);
            Directory.CreateDirectory(directory);
            lastChange=startTest=Now;
            Debug.Log("TOUR "+testKind+" started");
            Application.logMessageReceived+=ProbeLog;
            BindMonitor();ReportSetup();
        }
        static void EndTour(int status){
#if UNITY_EDITOR
            UnityEditor.EditorApplication.delayCall+=()=>UnityEditor.EditorApplication.Exit(status);
#else
            Application.Quit(status);
#endif
        }
        void ProbeLog(string message,string details,LogType type){
            if(type==LogType.Exception || type==LogType.Error || type==LogType.Assert){
                // Build tooling can put the process environment in a log
                // message. Store only the short headline, never the whole dump.
                var brief=message.Split('\n')[0];
                File.AppendAllText(Path.Combine(directory,"failure.log"),brief+"\n"+details+"\n");
                EndTour(3);
            }
        }
        partial void ReportSetup();
        partial void VideoFrame();
        partial void StopMovie();
        void PressAt(float x,float y){
            var p=new Vector2(x,y);
            input.Add(50,p,p,Vector2.zero,true,false);
            pendingUp=p;lastAction=Now;
        }
        void Snap(string name){
            if(pending!=null)return;
            if(File.Exists(Path.Combine(directory,name+".png")))return;
            pending=name;
        }
        void FinishTest(){
            if(testDone)return;
            testDone=true;
            StopMovie();
            Home();
            StartCoroutine(ExitAfterTeardown());
        }
        System.Collections.IEnumerator ExitAfterTeardown(){
            yield return null;
            yield return null;
#if UNITY_EDITOR_WIN
            // Editors share a local Android bridge. Offset teardown so the
            // three editors do not all request its shutdown simultaneously.
            if(testKind.EndsWith("guest"))yield return new WaitForSecondsRealtime(3f);
            if(testKind.EndsWith("host"))yield return new WaitForSecondsRealtime(6f);
#endif
            if(File.Exists(Path.Combine(directory,"failure.log"))){EndTour(3);yield break;}
            Application.logMessageReceived-=ProbeLog;
            Debug.Log("PASS "+testKind+" screens="+shots+" mixedInputs="+both+" buttonTaps="+moves);
            File.WriteAllText(Path.Combine(directory,"pass.txt"),"screens="+shots+" mixedInputs="+both+" buttonTaps="+moves);
            EndTour(0);
        }
        partial void ProbeInput(){
            if(string.IsNullOrEmpty(testKind) || testDone)return;
            input.Begin();
            if(table.Displaying && table.Eye.targetTexture!=monitor){
                table.Eye.targetTexture=monitor;
                table.Eye.cullingMask&=~(1<<5);
            }
            string state=page+"/"+sheet+"/"+(Live?frame.phase:-1)+"/"+(Live?frame.round:0);
            if(seen!=state){lastChange=Now;seen=state;Debug.Log("TOUR "+testKind+" "+state);}
            float life=Now-lastChange;
            if(Now-startTest>200 || page==Page.Failed){
                if(page==Page.Failed)Snap("NetworkError");
                Debug.LogError("Tour stopped at "+state+" step="+testStep+" "+issue);
                return;
            }
            if(pendingUp.HasValue){
                var p=pendingUp.Value;
                input.Add(50,p,p,Vector2.zero,false,true);pendingUp=null;
                return;
            }
#if UNITY_EDITOR_WIN
            if(testKind.StartsWith("xrroom")){TableMatch(life);return;}
            if(testKind.StartsWith("xr")){VirtualTable(life);return;}
#else
            if(testKind.StartsWith("xr")){Debug.LogError("Run XR Simulation in Unity Editor Play Mode.");return;}
#endif
            if(page==Page.Splash){if(age>.68f)Snap("Brand");return;}
            if(Now<firstTap || Now-lastAction<.108f)return;
            if(testKind=="tour" || testKind=="wide" || testKind=="tablet" || testKind=="spear")LocalTour(life);
            else RoomTour(life);
        }
        int LocalKit=>testKind=="tour"?0:testKind=="wide"?1:testKind=="tablet"?2:3;
        void Dress(float life,int desired){
            if(life<.37f)return;
            if(gear==0)Snap("Fists");
            if(life<.61f)return;
            if(gear!=desired){
                if(desired==0){PressAt(224,244);return;}
                if(gear==0){PressAt(538,248);return;}
                float w=Min(672,W*.411f),card=(w-30)/3;
                PressAt(Max(44,W*.041f)+(desired-1)*(card+15)+.5f*card,411);
                return;
            }
            if(gear>0)Snap(Gear.Icons[gear]);
            if(life>1.66f)PressAt(328,781);
        }
        void LocalTour(float life){
            float px=Max(48,W*.042f),w=Min(605,W*.371f);
            switch(page){
                case Page.Home:
                    if(sheet!=Sheet.None)return;
                    if(life>.37f)Snap("Home");
                    if(life<.74f)return;
                    if(testStep==0){PressAt(W-164,73);testStep++;}
                    else if(testStep==1){PressAt(W-69,73);testStep++;}
                    else if(testStep==2){PressAt(px+w*.72f,710);testStep++;}
                    else if(testStep>=6 && life>.8f){
                        if(both==0 || moves<2)Debug.LogError("Missing simultaneous inputs");else FinishTest();
                    }
                    break;
                case Page.Pick:
                    if(life>.38f)Snap("Pick");
                    if(life>.67f && testStep==3){PressAt(px+w*.71f,642);testStep++;}
                    if(life>1.21f){Snap("Kullu");if(life>1.44f)PressAt(px+w*.5f,768);}
                    break;
                case Page.Style:Dress(life,LocalKit);break;
                case Page.View:
                    if(life>.34f)Snap("View");
                    if(life>.68f)PressAt(C-357,549);
                    break;
                case Page.Placement:
                    if(life>.45f)Snap("Unsupported");
                    if(life>.81f)PressAt(C+220,637);
                    break;
                case Page.Live:
                    if(frame.g0!=LocalKit || !frame.Agreed){Debug.LogError("Practice kit lost");return;}
                    if(sheet==Sheet.Break){
                        if(life>.48f)Snap("Pause");
                        if(life>.87f)PressAt(C,317);
                        return;
                    }
                    if(frame.phase==1 && frame.round==2 && life>1){
                        Snap("Rematch");
                        if(life>1.27f){testStep=6;PressAt(64,83);}
                    }
                    if(frame.phase==1 && life>1.58f)Snap("FaceOff");
                    if(frame.round==2 && sheet==Sheet.None && testStep>=6 && life>.55f)PressAt(64,83);
                    if(frame.phase==2){
                        if(life>.63f && testStep==4){testStep=5;PressAt(64,83);return;}
                        Wrestle(false);
                        if(frame.Tick>150)Snap("Live");
                        if(frame.Tick>407)Snap("Exchange");
                    }
                    if(Result && elapsed>1.88f){
                        Snap("Results");
                        if(elapsed>2.44f)PressAt(px+260,630);
                    }
                    break;
            }
        }
        partial void ProbeEnd(){
            if(string.IsNullOrEmpty(testKind) || testDone)return;
            if(button!=0){moves++;if(stick.sqrMagnitude>.1f)both++;}
            if(sheet==Sheet.Help && seenLesson!=lesson){seenLesson=lesson;lastChange=Now;}
            if(sheet==Sheet.Help && Now-lastChange>.39f && page==Page.Home){
                Snap("Help"+lesson);
                if(Now-lastAction>.53f && !pendingUp.HasValue)QueueTap(C+370,739);
            }
            if(sheet==Sheet.Options && Now-lastChange>.39f && page==Page.Home){
                Snap("Options");
                if(Now-lastAction>.51f && !pendingUp.HasValue)QueueTap(C+402,131);
            }
            if(sheet==Sheet.Break && testStep>=6 && Now-lastChange>.38f && !pendingUp.HasValue)QueueTap(C,712);
            if(sheet==Sheet.Leave && testStep>=6 && Now-lastChange>.4f && !pendingUp.HasValue)QueueTap(C,728);
            if(pending!=null){
                GrabFrame();File.WriteAllBytes(Path.Combine(directory,pending+".png"),frameGrab.EncodeToPNG());
                Debug.Log("CAPTURE "+pending);pending=null;shots++;
            }
            VideoFrame();
        }
        void QueueTap(float x,float y){pendingUp=new Vector2(x,y);lastAction=Now;}
        void Wrestle(bool defensive){
            if(Fan || !frame.Playing || Result)return;
            Fighter self=frame.Side(Seat),other=frame.Side(1-Seat);
            var diff=other.Position-self.Position;
            float gap=diff.magnitude;
            Vector2 dir=court.ToStick(diff.normalized);
            bool linger=defensive && (frame.Tick/90)%5==1;
            Vector2 held=homeStick+(linger?-105:98)*new Vector2(dir.x,-dir.y);
            input.Add(1,held,homeStick,Vector2.zero,false,false);
            if(gap>1.62f || linger || Now<nextAttack || frame.Tick-lastTapTick<6 && frame.Tick>=lastTapTick)return;
            int m=0;
            if(self.Action==Move.Held && self.Age>=5)m=3;
            else if(self.Action==Move.Hold && self.Age>7)m=self.Energy>=20?4:2;
            else if((self.Action==Move.Free || self.Action==Move.Guard ||
                    self.Action>=Move.Punch && self.Action<=Move.Slam && self.Duration-self.Age<6) && self.Energy>=11){
                if(self.Combo==2 || gap>1.46f)m=2;
                else m=(moves%8) switch{0 or 4=>3,3=>2,6=>4,_=>1};
                if(defensive)m=(moves%3)+1;
            }
            if(m==0)return;
            var p=ActionCenter(m);
            input.Add(2,p,p,Vector2.zero,true,false);
            nextAttack=Now+(defensive?.44f:.115f);lastTapTick=frame.Tick;
        }
        // Exercise a longer tactical round. Only use the same two touches as a
        // phone, with no access to the server's clock, seed or damage values.
        int lastWeatherTick=-1;
        void WinterTour(bool hosting,bool watching){
            if(!frame.Playing || sheet!=Sheet.None)return;
            int tick=frame.Tick;
            if(tick<lastWeatherTick)return;
            int passed=lastWeatherTick<0?0:Clamp(tick-lastWeatherTick,0,8);
            lastWeatherTick=tick;
            if(tick>3720)Snap("FinalFrost");
            if(watching){
                // Continuous, slow spectator orbit. Try a different elevation
                // across the far side, keeping the wrestlers inside the mat.
                if(tick>508 && passed>0){
                    float t=tick/60f;
                    var mid=new Vector2(C,440);
                    var delta=new Vector2(-.968f*passed,passed*.205f*Cos((t-8)*.171f));
                    input.Add(9,mid+delta,mid,delta,false,false);
                }
                return;
            }
            int beat=tick%720;
            if(tick<346 || tick>=3970 || (tick<3480 && beat>=635)){
                Wrestle(!hosting);return;
            }
            Fighter p=frame.Side(Seat);
            if(p.Event==Impact.Burst)Snap("Dash");
            if(p.Warm && tick>530)Snap("Chai");
            if(p.Ice && tick>920)Snap("Skate");
            Vector3 target=beat<277?frame.Chai:frame.Ice(hosting?0:1);
            if(!hosting && beat<277)target+=new Vector3(-.46f,0,.14f);
            if(beat>419)target=frame.Side(1-Seat).Position;
            var deltaPos=target-p.Position;
            // Repeat a deliberate flick with a short release between strokes.
            if(beat>=402 && beat<420 || beat>=426 && beat<432 || deltaPos.sqrMagnitude<.028f)return;
            Vector2 dir=court.ToStick(deltaPos.normalized);
            Vector2 at=homeStick+93*new Vector2(dir.x,-dir.y);
            input.Add(1,at,homeStick,Vector2.zero,false,false);
            if(beat>516 && (tick%65)<7 && tick-lastTapTick>36 && deltaPos.magnitude<1.42f){
                var hit=ActionCenter(hosting?1:2);
                input.Add(2,hit,hit,Vector2.zero,true,false);lastTapTick=tick;
            }
        }
        bool sentThrow,sawSplat,sawChai,secondThrow;
        void CrowdTour(float life){
            var snow=frame.snow;
            if(snow==null){Debug.LogError("Missing audience state");return;}
            int t=frame.Tick;
            if(snow.Flying(t) && t-snow.at>=18)Snap("Snowball");
            if(snow.Patch(t) && t-snow.at-snow.flight<=43){
                sawSplat=true;Snap("Landed");
            }
            if(frame.Boosted){
                sawChai=true;Snap("HotChai");
            }
            if(!Fan)return;
            if(sheet==Sheet.Policy){
                if(life>.36f)Snap("SnowAllowed");
                if(life>4.4f)PressAt(C+349,708);
                return;
            }
            if(!sentThrow && t>87 && frame.ReadyToThrow(0)){
                sentThrow=true;PressAt(SnowX(0)+ThrowWidth*.5f,793);return;
            }
            if(t>235 && testStep<2){
                if(!link.LastAllowed || link.LastDecision!="Snowball  /  crowd-throw" || !sawSplat){
                    Debug.LogError("Snowball action or impact missing");return;
                }
                PressAt(W-64,83);testStep=2;return;
            }
            if(testStep>=2 && !sawChai && Now-cheerTime>=1.51f){
                PressAt(W-213,791);return;
            }
            if(t>970 && !secondThrow && frame.ReadyToThrow(1)){
                secondThrow=true;PressAt(SnowX(1)+ThrowWidth*.5f,793);
            }
        }
        void RoomTour(float life){
            bool hosting=testKind.EndsWith("host"),spectating=testKind.EndsWith("fan");
            bool fists=testKind.StartsWith("fists");
            var file=Path.Combine(shared,"invite.txt");
            switch(page){
                case Page.Home:
                    if(life<.7f)return;
                    PressAt(208,hosting?464:spectating?711:595);break;
                case Page.Pick:
                    if(life>.61f)PressAt(326,774);break;
                case Page.Invite:
                    if(life<.46f)return;
                    Snap(spectating?"SpectateCode":"JoinCode");
                    if(!File.Exists(file))return;
                    string room=File.ReadAllText(file);
                    if(room.Length!=7)return;
                    if(code.Length<7){
                        int i=CodeKeys.IndexOf(room[code.Length]);
                        float w=Min(1190,W-145),key=(w-7*13)/8;
                        PressAt(C-w*.5f+i%8*(key+13)+key*.5f,388+90*(i/8));
                    }else if(Now-lastAction>.39f){Snap("CodeEntered");PressAt(C+357,782);}
                    break;
                case Page.Style:Dress(life,fists?0:hosting?1:3);break;
                case Page.View:if(life>.46f)PressAt(C+359,550);break;
                case Page.Lobby:
                    if(hosting && !File.Exists(file)){
                        // Publish atomically so neither reader can observe a
                        // partially written file or hit the writer's share lock.
                        File.WriteAllText(file+".tmp",link.Code);
                        File.Move(file+".tmp",file);
                    }
                    if(life>.47f)Snap("Lobby");
                    if(life>.62f && testStep==0){
                        if(Placed)PressAt(W-624,801);
                        else PressAt(Max(52,W*.041f)+Min(552,W*.348f)-125,596);
                        testStep=1;
                    }
                    if(sheet==Sheet.Policy){
                        if(life>.33f)Snap("Cedar");
                        if(life>1.65f)PressAt(C+349,708);
                        return;
                    }
                    if(hosting && testStep==1 && frame.fans>0 && frame.CanStart && life>2.64f){
                        Snap("Paired");
                        if(life>3.11f){if(Placed)PressAt(W-257,803);else PressAt(293,715);}
                    }
                    break;
                case Page.Live:
                    if(frame.g0!=(fists?0:1) || frame.g1!=(fists?0:3)){Debug.LogError("Room kit lost");return;}
                    if(frame.round>=2){
                        if(life>.85f && frame.phase==1){Snap("Rematch");}
                        // End the audience view first. A simultaneous teardown
                        // can correctly close the room while the spectator is
                        // still saving the rematch and look like a lost socket.
                        if(spectating){
                            if(life>1.65f || frame.phase==2)FinishTest();
                        }else if(frame.fans==0 && both>0 && (life>1.7f || frame.phase!=1)){
                            FinishTest();
                        }
                        return;
                    }
                    if(frame.phase==1 && life>1.36f)Snap("Intro");
                    if(frame.phase==2){
                        if(life>.63f)Snap("Live");
                        CrowdTour(life);
                        // Allow a clear first throw at a stationary target,
                        // then use normal movement, throws and attacks.
                        if(frame.Tick>198){
                            if(testKind.StartsWith("fistswinter"))WinterTour(hosting,spectating);
                            else if(!spectating)Wrestle(!hosting);
                        }
                        if(frame.paused>0)Snap("Reconnect");
                        if(frame.Tick>540)Snap("Fight");
                    }
                    if(Result && elapsed>2f){
                        if(!sawSplat || !sawChai){Debug.LogError("Missing match weather");return;}
                        Snap("Final");
                        if(!spectating && !voted && elapsed>2.65f){voted=true;PressAt(310,645);}
                    }
                    break;
            }
        }
    }
}
#endif
