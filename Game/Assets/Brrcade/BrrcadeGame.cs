using System;
using UnityEngine;
using UnityEngine.InputSystem.EnhancedTouch;
using static UnityEngine.Mathf;
using static Brrcade.Paint;

namespace Brrcade
{
    // The shell owns input, preferences and the active game. Match, placement,
    // presentation and online transport never have to know about menus.
    public sealed partial class BrrcadeGame : MonoBehaviour
    {
        enum Page { Splash,Home,Pick,Style,Invite,View,Placement,Connecting,Lobby,Live,Failed }
        enum Sheet { None,Options,Help,About,Break,Leave,Policy,Align }
        enum Role { Host,Guest,Fan,Practice }
        const string CodeKeys="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        readonly Hands input=new Hands();
        readonly Practice bot=new Practice();
        Tabletop table;
        Court court;
        Board ui;
        SoundRig sound;
        MatchLink link;
        Page page;
        Sheet sheet,from;
        Role mode;
        Frame frame;
        int hero,lastPhase=-1,lastRound,lesson;
        string code="",notice,issue;
        float age,prompt,clock,delta,elapsed,menuSince,spin,firstTap,into;
        bool economy,silent,shy,quiet,background,realigning,waitingForTable,canRetry;
        bool Solo=>mode==Role.Practice;
        int Seat=>Solo?0:(int)mode;
        int First=>link!=null && link.Engine!=null?link.FirstHero:hero;
        bool Remote=>mode==Role.Guest || mode==Role.Fan;
        bool Fan=>mode==Role.Fan;
        bool Live=>page==Page.Live && frame!=null;
        bool Result=>Live && frame.phase==3;
        bool Placed=>table.Confirmed;
        bool LocalPause=>Solo && Live && !Result && (sheet!=Sheet.None || !table.Tracking && Placed || background);
        bool BeenHere=>PlayerPrefs.GetInt("coached",0)==1;
        float W=>ui.W;
        float C=>ui.C;
        float Now=>Time.realtimeSinceStartup;
        string NameOf(int seat)=>((First^seat)==0?"MIRCHI":"KULLU");
        Color ColorOf(int seat)=>(First^seat)==0?Red:Sky;
        static bool Read(string key)=>PlayerPrefs.GetInt(key,0)!=0;
        static void Save(string key,bool value){PlayerPrefs.SetInt(key,value?1:0);PlayerPrefs.Save();}

#if !BRRCADE_DIAGNOSTIC
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Run(){new GameObject("Brrcade").AddComponent<BrrcadeGame>();}
#endif
        void Awake(){
            QualitySettings.vSyncCount=0;
            QualitySettings.shadows=ShadowQuality.Disable;
            QualitySettings.anisotropicFiltering=AnisotropicFiltering.Disable;
            Application.runInBackground=true;
            economy=Read("eco");silent=Read("muted");shy=Read("quiet");quiet=Read("noRumble");
            EnhancedTouchSupport.Enable();
            table=gameObject.AddComponent<Tabletop>();
            sound=new SoundRig(transform);
            court=new Court(transform);
            ui=new Board(transform,input);
            Settings();
            Go(Page.Splash);
#if UNITY_ANDROID && !UNITY_EDITOR
            Screen.fullScreen=true;
#endif
            ProbeStart();
        }
        void Settings(){
            Application.targetFrameRate=economy?30:60;
            QualitySettings.antiAliasing=economy?0:2;
            court.Economy=economy;
            sound.Music=!shy;sound.Effects=!silent;sound.Haptics=!quiet;
        }
        void Go(Page where){
            page=where;sheet=Sheet.None;age=0;prompt=0;
            if(where!=Page.Lobby)table.ShowGuide=false;
            pinchActive=false;
            firstTap=Now+.19f;
            input.Block();
            ResetInput();
            if(where==Page.Home || where==Page.Pick || where==Page.Style)spin=0;
            if(where==Page.Live || where==Page.Placement || where==Page.Lobby)Screen.sleepTimeout=SleepTimeout.NeverSleep;
            else Screen.sleepTimeout=SleepTimeout.SystemSetting;
        }
        void Open(Sheet pane){
            if(pane==Sheet.Align){
                if(!Placed || !table.Tracking)return;
                if(page==Page.Lobby && !Fan && !waitingForTable){
                    waitingForTable=true;link?.Edit();
                }
                pinchActive=false;table.ShowGuide=false;table.SaveTrim();
            }
            from=sheet;sheet=pane;menuSince=Now;ResetInput();input.Block();lesson=0;
        }
        void Close(Sheet pane=Sheet.None){sheet=pane;menuSince=Now;input.Block();ResetInput();}
        void Tip(string message,float seconds=2.3f){prompt=Now+seconds;notice=message;}
        void Release(){
            link?.Dispose();link=null;
            table.End();frame=null;realigning=false;waitingForTable=false;editing=false;gear=0;
            court.Reset();lastPhase=-1;lastRound=0;
        }
        void Home(){Release();Go(Page.Home);}
        void Select(Role role){
            mode=role;code="";gear=0;editing=false;hero=PlayerPrefs.GetInt("hero",0)==1?1:0;
            Go(Remote?Page.Invite:Page.Pick);
        }
        void StartRoom(){
            link?.Dispose();
            link=new MatchLink(Seat,hero,Remote?code:"",Placed?table.Layout:null,gear);
            Go(Page.Connecting);
        }
        void ChooseAR(){
            table.Begin(mode==Role.Host && link==null,Remote || realigning?link?.Layout:null);
            Go(Page.Placement);
        }
        void Enter(bool useCamera){
            if(!useCamera)table.End();
            court.Reset();
            if(realigning){FinishAlignment();return;}
            if(Solo){PracticeRound(1);return;}
            if(mode==Role.Host){StartRoom();return;}
            if(link==null){Home();return;}
            if(mode==Role.Guest)link.Ready(gear);
            if(frame!=null && frame.phase>0)Go(Page.Live);else Go(Page.Lobby);
        }
        void PracticeRound(int number){
            uint seed=unchecked((uint)(DateTime.UtcNow.Ticks^Environment.TickCount));
            int rival=gear==0?0:1+(int)(seed%3);
            bot.Start(0,seed,number,gear,rival,warmup);frame=bot.Current;court.Reset();
            Go(Page.Live);UpdatePhase();
        }
        void Fail(string message){
            issue=message;
            int selected=gear;
            canRetry=page==Page.Connecting && link?.NetworkFailure==true;
            if(canRetry && Placed && mode==Role.Host){
                // Keep the local anchor if opening the room timed out. This
                // avoids asking the host to line everything up a second time.
                link.Dispose();link=null;frame=null;
            }else{
                Release();
                if(canRetry)gear=selected;
            }
            Go(Page.Failed);sound.Play(Cue.Error);
        }
        void Network(){
            if(link==null)return;
            link.Pump();
            if(link.Error!=null){Fail(link.Error);return;}
            if(link.State==null || !link.Connected)return;
            frame=link.State;
            if(page==Page.Connecting){
                code=link.Code;
                if(mode==Role.Guest){
                    gear=frame.g0==0?0:previousWeapon;
                    Go(Page.Style);
                }else if(Fan)Go(Page.View);
                else Go(Page.Lobby);
            }
            if(frame.phase>0 && (page==Page.Lobby || editing || realigning && page==Page.Placement)){
                if(realigning){
                    // A guest may have begun a rescan just as the host
                    // started the fight. Restore a playable camera immediately.
                    table.End();realigning=false;court.Reset();
                }
                waitingForTable=false;editing=false;Go(Page.Live);
            }
        }
        void UpdatePhase(){
            if(!Live)return;
            if(lastRound!=frame.round){
                lastRound=frame.round;lastPhase=-1;
                ResetBattle();court.Reset();
                sheet=Sheet.None;prompt=0;
            }
            if(frame.phase!=lastPhase){
                int old=lastPhase;
                lastPhase=frame.phase;into=0;
                if(frame.phase==1){sound.Play(Cue.Entry);ResetInput();}
                if(frame.phase==2 && old==1){sound.Play(Cue.Bell);sound.Rumble(1);}
                if(frame.phase==3){
                    elapsed=0;sheet=Sheet.None;prompt=0;ResetInput();
                    sound.Play(Cue.End);sound.Rumble(3);
                }
            }
        }
        void Tick(){
            if(!Live)return;
            bool tracking=!Placed || table.Tracking;
            bool move=sheet==Sheet.None && frame.Playing && tracking && !Fan && (Solo || link.Connected);
            if(move)Drive();else ResetInput();
            if(sheet==Sheet.None && !Placed && (frame.phase==2 || Fan && frame.phase==1))Rotate();
            Vector2 direction=move?court.ToRing(stick):Vector2.zero;
            if(move && !Solo)court.Motion.Read(Seat,direction,button,Now,link.Travel);
            else court.Motion.Clear();
            if(Solo){
                if(!LocalPause)bot.Update(delta,direction,button);
            }else if(!Fan)link.Input(direction,button);
            UpdatePhase();
            if(!(LocalPause || frame.paused!=0 || !Solo && !link.Connected))into+=delta;
            if(frame.phase==3)elapsed+=delta;
            Events();
        }
        void Update()
        {
            delta=Min(.15f,Time.unscaledDeltaTime);
            clock+=delta;age+=delta;
            input.Begin();input.Read();ProbeInput();
            if(Now<firstTap)input.Block();
            if(!background)Network();
            if(page==Page.Splash && (age>=1.35f || (age>.45f && input.Count>0)))Go(Page.Home);
            if(page==Page.Placement && table.Confirmed)Enter(true);
            if(table.Step==Placement.Problem && page!=Page.Placement){
                string reason=table.Problem;table.End();Tip(reason,5);
                if(page==Page.Failed)canRetry=false;
                if(sheet==Sheet.Align)Close();
            }
            if(page==Page.Lobby && link!=null && !Fan)TableReadiness();
            if(input.Back && !input.Closed)Back();
            UpdatePhase();Tick();
            var shot=page switch{
                Page.Pick or Page.Style=>Shot.Pick,
                Page.Lobby or Page.Connecting=>Shot.Waiting,
                Page.Placement when table.Displaying=>Shot.Preview,
                Page.Live=>Shot.Match,
                _=>Shot.Poster
            };
            float ageOfFrame=link!=null && frame!=null && frame.Playing?Max(0,Now-link.ReceivedAt):0;
            float axis=page==Page.Style?.707f:shot==Shot.Pick?.706f:shot==Shot.Waiting?.699f:shot==Shot.Match?.686f:.702f;
            axis=(input.Area.xMin+axis*input.Area.width)/input.PixelsWide;
            court.Draw(shot,table,frame,page==Page.Style && !Placed?PreviewHero:First,clock,delta,elapsed,axis,spin,ageOfFrame,
                gear,page==Page.Style || page==Page.Placement?Seat:-1);
            ui.Begin(clock);
            ui.Off=sheet!=Sheet.None;
            if(sheet!=Sheet.Align)switch(page){
                case Page.Splash:Splash();break;
                case Page.Home:Front();break;
                case Page.Pick:Pick();break;
                case Page.Style:FightStyle();break;
                case Page.Invite:Invite();break;
                case Page.View:View();break;
                case Page.Placement:Place();break;
                case Page.Connecting:Connecting();break;
                case Page.Lobby:Lobby();break;
                case Page.Live:Match();break;
                case Page.Failed:Failed();break;
            }
            ui.Off=false;ui.Opacity=1;ui.Y=0;
            if(sheet==Sheet.Align)AdjustView();
            else if(sheet!=Sheet.None)Panel();
            if(link!=null && link.Reconnecting && page!=Page.Live)Banner("Reconnecting to the arena…",Gold,799);
            else if(prompt>Now && sheet==Sheet.None)Banner(notice,Paper,806);
            if(page!=Page.Splash && age>0 && age<.15f)ui.Cover(Alpha(Night,.28f*(1-age/.15f)));
            if(ui.Clicked){sound.Play(Cue.Tap);sound.Rumble(0);}
            sound.Tick(delta,page==Page.Live && !Result,LocalPause || page==Page.Placement);
            ui.End();
            ProbeEnd();
        }
        void Back(){
            if(sheet!=Sheet.None){
                if(sheet==Sheet.Align){table.UndoTrim();Close(from);}
                else if(sheet==Sheet.Help || sheet==Sheet.About || sheet==Sheet.Policy)Close(from);
                else Close();
                return;
            }
            switch(page){
                case Page.Home:Open(Sheet.Options);break;
                case Page.Placement:
                    if(table.Measuring || table.Step==Placement.EdgeSize){table.BackOne();break;}
                    table.End();
                    if(realigning)FinishAlignment();
                    else Go(Page.View);
                    break;
                case Page.Style:CloseGear(false);break;
                case Page.View:
                    if(Fan){Release();Go(Page.Invite);}
                    else Go(Page.Style);
                    break;
                case Page.Lobby:Open(Sheet.Leave);break;
                case Page.Live:Open(Result?Sheet.Leave:Sheet.Break);break;
                default:Home();break;
            }
        }
        void OnApplicationPause(bool paused){
            if(paused==background)return;
            background=paused;
            link?.Focus(!paused);
            if(paused){
                ResetInput();
                if(Solo && Live && !Result && sheet==Sheet.None)Open(Sheet.Break);
            }
#if UNITY_ANDROID && !UNITY_EDITOR
            else Screen.fullScreen=true;
#endif
        }
        void OnDestroy(){
            link?.Dispose();sound?.Dispose();
            Screen.sleepTimeout=SleepTimeout.SystemSetting;
            EnhancedTouchSupport.Disable();
        }

        partial void ProbeStart();
        partial void ProbeInput();
        partial void ProbeEnd();
    }
}
