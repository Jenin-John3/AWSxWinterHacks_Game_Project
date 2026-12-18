using System;
using System.Text;
using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Threading;
using System.Threading.Tasks;
using UnityEngine;

namespace Brrcade
{
    // All JSON deserialization and game state updates run on Unity's main thread.
    // The network thread has one sender, one receiver and a bounded message queue.
    public sealed class MatchLink : IDisposable
    {
        const string Endpoint="wss://brrcade-akhada.campusdrop-fft26.workers.dev/v1/play";
        [Serializable] class Hello {
            public string t="hello",resume;
            public int v=3,seat,hero,gear;
            public float[] layout;
        }
        [Serializable] class InputPacket {
            public string t="input";
            public int q,b;
            public float x,z;
        }
        [Serializable] class Message {
#pragma warning disable CS0649
            public string t,reason,token,code,cedar,action,rule;
            public int hero,seat;
            public bool allow,control;
            public float[] layout;
#pragma warning restore CS0649
        }
        sealed class Wire {
            public readonly CancellationTokenSource stop=new CancellationTokenSource();
            public readonly ConcurrentQueue<string> incoming=new ConcurrentQueue<string>();
            public readonly ConcurrentQueue<string> outgoing=new ConcurrentQueue<string>();
            public readonly SemaphoreSlim ready=new SemaphoreSlim(0);
            public bool Closed=>stop.IsCancellationRequested;
            public volatile bool done;
            public void Send(string json){
                if(Closed || done)return;
                if(outgoing.Count>=32){Abort();return;}
                outgoing.Enqueue(json);ready.Release();
            }
            public void Abort(){if(!Closed)stop.Cancel();}
            static async Task<ClientWebSocket> Dial(string code,CancellationToken ct){
                var socket=new ClientWebSocket();
                try{
                    socket.Options.KeepAliveInterval=TimeSpan.FromSeconds(8);
                    if(code.Length>0)socket.Options.SetRequestHeader("X-Brrcade-Room",code);
                    await socket.ConnectAsync(new Uri(Endpoint),ct).ConfigureAwait(false);
                    return socket;
                }catch{
                    socket.Dispose();throw;
                }
            }
            public void Open(string code,string hello,bool resume)
            {
                _=Task.Run(async ()=>{
                    ClientWebSocket socket=null;
                    var ct=stop.Token;
                    try {
                        // Budget the handshake separately from the session. A
                        // dropped seat has only 25 seconds including retries.
                        using(var connect=CancellationTokenSource.CreateLinkedTokenSource(ct)){
                            connect.CancelAfter(resume?5400:6800);
                            socket=await SeatConnection.Open(token=>Dial(code,token),
                                code.Length==0?0:resume?1450:2350,connect.Token).ConfigureAwait(false);
                        }
                        ct.ThrowIfCancellationRequested();
                        Send(hello);
                        var reader=Read(socket,ct);
                        var writer=Write(socket,ct);
                        var finished=await Task.WhenAny(reader,writer).ConfigureAwait(false);
                        if(finished==writer && writer.Status==TaskStatus.RanToCompletion && !ct.IsCancellationRequested){
                            // An intentional Leave is the only clean writer exit.
                            // Let the room acknowledge it by closing the stream.
                            // Aborting as soon as SendAsync returns can discard
                            // buffered data and hold a vacant seat for 25 s.
                            await Task.WhenAny(reader,Task.Delay(1350,ct)).ConfigureAwait(false);
                        }
                        Abort();
                        await Task.WhenAll(reader,writer).ConfigureAwait(false);
                    } catch(Exception ex) {
                        if(!Closed)incoming.Enqueue("!"+ex.GetType().Name);
                    } finally {
                        Abort();
                        socket?.Abort();
                        socket?.Dispose();
                        done=true;
                    }
                });
            }
            async Task Read(ClientWebSocket socket,CancellationToken ct)
            {
                var data=new byte[8192];
                while(!ct.IsCancellationRequested){
                    int count=0;
                    WebSocketReceiveResult result;
                    do{
                        if(count==data.Length)return;
                        result=await socket.ReceiveAsync(new ArraySegment<byte>(data,count,data.Length-count),ct).ConfigureAwait(false);
                        if(result.MessageType!=WebSocketMessageType.Text)return;
                        count+=result.Count;
                    }while(!result.EndOfMessage);
                    if(incoming.Count>=150)return;
                    incoming.Enqueue(Encoding.UTF8.GetString(data,0,count));
                }
            }
            async Task Write(ClientWebSocket socket,CancellationToken ct)
            {
                while(!ct.IsCancellationRequested){
                    await ready.WaitAsync(ct).ConfigureAwait(false);
                    if(!outgoing.TryDequeue(out var json))continue;
                    byte[] data=Encoding.UTF8.GetBytes(json);
                    await socket.SendAsync(new ArraySegment<byte>(data),WebSocketMessageType.Text,true,ct).ConfigureAwait(false);
                    if(json==Leave)return;
                }
            }
        }
        const string Leave="{\"t\":\"leave\"}";
        public string Code{get;private set;}
        public int Seat{get;private set;}
        public int FirstHero{get;private set;}
        public float[] Layout{get;private set;}
        public string Engine{get;private set;}
        public string ControlPolicy{get;private set;}
        public bool HasControl{get;private set;}
        public bool Connected{get;private set;}
        public Frame State{get;private set;}
        public string Error{get;private set;}
        public bool NetworkFailure{get;private set;}
        public int Attempt=>Mathf.Clamp(attempts,1,4);
        public string LastDecision{get;private set;}
        public bool LastAllowed{get;private set;}
        public float ReceivedAt{get;private set;}
        public bool Reconnecting=>!Connected && !closed && Error==null && Engine!=null;
        Wire wire;
        readonly InputPacket sample=new InputPacket();
        readonly Hello hello;
        string credential="";
        float pingAt,sentPing,sendAt,lastPacket,tryAt,offlineSince;
        float rateTime,credits=12;
        public float Travel{get;private set;}=.08f;
        int attempts;
        bool closed,background;
        int choice=-1; // -2 means editing, -1 means no outstanding intent
        float retryChoice;
        Vector2 prior;

        public MatchLink(int seat,int hero,string code,float[] layout,int gear=0)
        {
            if(seat<0||seat>2)throw new ArgumentOutOfRangeException(nameof(seat));
            Seat=seat;Code=code??"";
            hello=new Hello{seat=seat,hero=hero,gear=seat==0?gear:0,layout=layout??new[]{.60f,0,0,0,0}};
            Open();
        }
        void Open(){
            wire?.Abort();
            lastPacket=Time.realtimeSinceStartup;
            wire=new Wire();
            hello.resume=credential;
            wire.Open(Code,JsonUtility.ToJson(hello),credential.Length>0);
            hello.resume="";
            attempts++;
        }
        public void Ready(int gear=0){
            if(Seat>1 || gear<0 || gear>3)return;
            choice=gear;PublishChoice();
        }
        public void Edit(){
            if(Seat>1)return;
            choice=-2;PublishChoice();
        }
        void PublishChoice(){
            if(!Connected || choice==-1)return;
            if(choice==-2)Send("edit");
            else wire.Send("{\"t\":\"ready\",\"gear\":"+choice+"}");
            retryChoice=Time.realtimeSinceStartup+.48f;
        }
        public void Start()=>Send("start");
        public void Cheer()=>Send("cheer");
        public void Snowball(int target){
            if(!Connected || Seat!=2 || target<0 || target>1 || State==null || !State.ReadyToThrow(target))return;
            wire.Send(target==0?"{\"t\":\"snow\",\"target\":0}":"{\"t\":\"snow\",\"target\":1}");
        }
        public void Again()=>Send("again");
        void Send(string command){if(Connected)wire.Send("{\"t\":\""+command+"\"}");}

        public void Input(Vector2 dir,int button){
            if(!Connected || !HasControl || State==null || !State.Playing)return;
            float now=Time.realtimeSinceStartup;
            float change=(dir-prior).sqrMagnitude;
            bool stop=dir.sqrMagnitude<.0001f;
            bool edge=stop!=(prior.sqrMagnitude<.0001f);
            // Starting, braking, reversing and pressing a button get priority.
            // Save room for taps and ping even at a 120 Hz touch sample rate.
            credits=Mathf.Min(12,credits+Mathf.Max(0,now-rateTime)*29);rateTime=now;
            if(button==0){
                if(credits<(edge?1:3))return;
                if(!edge && now<sendAt && change<.34f)return;
                if(!edge && change<.0016f && now<sendAt+(stop?.34f:.075f))return;
            }
            credits-=1;
            sample.x=Mathf.Clamp(dir.x,-1,1);sample.z=Mathf.Clamp(dir.y,-1,1);
            sample.b=button;sample.q++;
            wire.Send(JsonUtility.ToJson(sample));prior=dir;sendAt=now+.034f;
        }
        public void Focus(bool active){
            background=!active;
            if(background){
                wire?.Abort();wire=null;Connected=false;
                if(offlineSince==0)offlineSince=Time.realtimeSinceStartup;
            }else tryAt=0;
        }
        public void Pump(){
            if(closed || background || Error!=null)return;
            float now=Time.realtimeSinceStartup;
            if(wire==null){if(now>=tryAt)Open();return;}
            while(wire.incoming.TryDequeue(out string json)){
                lastPacket=now;
                if(json.StartsWith("!",StringComparison.Ordinal))continue;
                try{
                    var m=JsonUtility.FromJson<Message>(json);
                    if(m==null)throw new FormatException();
                    switch(m.t){
                        case "welcome":
                            if(m.seat!=Seat || m.code?.Length!=7 || m.layout?.Length!=5 || (Seat<2 && m.token?.Length!=48))
                                throw new FormatException();
                            Connected=true;attempts=0;offlineSince=0;
                            Code=m.code;Engine=m.cedar;credential=m.token??"";
                            HasControl=m.control;ControlPolicy=m.rule;FirstHero=m.hero;Layout=m.layout;
                            pingAt=now+.16f;sentPing=0;credits=12;rateTime=now;
                            prior=Vector2.zero;sendAt=0;
                            break;
                        case "pong":
                            if(sentPing>0){
                                float delay=Mathf.Clamp(now-sentPing,.018f,.16f);
                                Travel=Mathf.Lerp(Travel,delay,.34f);sentPing=0;
                            }
                            break;
                        case "s":
                            var f=JsonUtility.FromJson<Frame>(json);
                            if(!f.Valid || f.snow==null || !f.snow.Valid)throw new FormatException();
                            State=f;ReceivedAt=now;
                            if(f.phase>0)choice=-1;
                            else if(choice!=-1 && Seat<2 && now>=retryChoice){
                                bool ready=(f.ready&(1<<Seat))!=0;
                                if(choice==-2?ready:(!ready || f.Gear(Seat)!=choice))PublishChoice();
                            }
                            break;
                        case "rule":
                            LastDecision=m.action+"  /  "+m.rule;LastAllowed=m.allow;
                            break;
                        case "error":
                            if(m.reason=="timeout" || m.reason=="slow"){wire.Abort();break;}
                            Fail(m.reason);return;
                    }
                }catch(Exception){Fail("version");return;}
            }
            if(Connected && now>=pingAt){sentPing=now;Send("ping");pingAt=now+1.8f;}
            // Keep a main-thread deadline as well. Mobile transports may
            // complete their cancellation callbacks late after a network loss.
            if(now-lastPacket>(Connected?5.2f:credential.Length>0?6.3f:8f))wire.Abort();
            if(wire.done || wire.Closed){
                Connected=false;wire=null;
                if(offlineSince==0)offlineSince=now;
                // Fast DNS failures can use all four opening tries in a few
                // seconds. A player with a seat should get more of the grace
                // window to move between Wi-Fi and mobile data.
                bool recovering=Seat<2 && credential.Length>0;
                if((!recovering && attempts>=4) || now-offlineSince>26f){Fail("network");return;}
                tryAt=now+(recovering?Mathf.Min(2.5f,.19f*(1<<Mathf.Min(4,attempts))):
                    Mathf.Min(3f,.32f*(1<<Mathf.Min(4,attempts))));
            }
        }
        void Fail(string cause){
            wire?.Abort();Connected=false;
            NetworkFailure=cause=="network";
            Error=cause switch {
                "expired"=>"The session expired. Create a new arena.",
                "missing" or "host-left"=>"No arena found. Check the code with the host.",
                "occupied"=>"Both fighters are taken. Join as a spectator.",
                "full"=>"The stands are full. Try again in a moment.",
                "replaced"=>"This seat reconnected on another session.",
                "ended"=>"The host closed the arena.",
                "rate"=>"Too many requests. Wait a minute, then retry.",
                "version"=>"Use the same Brrcade version as the host.",
                "invalid"=>"This room request could not be accepted.",
                _=>"Could not reach the arena. Check your internet connection."
            };
        }
        public void Dispose(){
            if(closed)return;
            closed=true;
            if(Connected && wire!=null){wire.Send(Leave);wire.stop.CancelAfter(1600);}
            else wire?.Abort();
            Connected=false;credential="";
        }
    }
}
