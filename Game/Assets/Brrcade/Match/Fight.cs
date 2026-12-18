using System;
using System.Runtime.InteropServices;
using UnityEngine;

namespace Brrcade
{
    public enum Move {
        Free, Punch, Kick, Grab, Slam, Hold, Held, Launch, Thrown, Hit, Down,
        Rise, Guard, Block, Break, Finish, Finished, Win, Lose, Draw
    }
    public enum Impact { None, Connect, Boot, Catch, Crash, Tumble, Escape, Parry, Miss, Knockout, Burst, Counter }

    // Snapshot layout is defined by Akhada.cpp::expose(). A live client only
    // reads these fields. Practice copies them from the same native rules.
    public readonly struct Fighter
    {
        readonly float[] v;
        readonly int at;
        public Fighter(float[] values,int i){ v=values; at=8+24*i; }
        public Vector3 Position=>new Vector3(v[at],0,v[at+1]);
        public Vector3 Velocity=>new Vector3(v[at+2],0,v[at+3]);
        public Vector3 Forward=>new Vector3(v[at+4],0,v[at+5]);
        public float Health=>v[at+6];
        public float Energy=>v[at+7];
        public Move Action=>(Move)v[at+8];
        public float Age=>v[at+9];
        public float Duration=>v[at+10];
        public int Combo=>(int)v[at+11];
        public Impact Event=>(Impact)v[at+12];
        public int Stamp=>(int)v[at+13];
        public int Damage=>(int)v[at+14];
        public bool Warm=>v[at+15]>0;
        public bool Ice=>v[at+16]>0;
        public int Hits=>(int)v[at+17];
        public int Total=>(int)v[at+18];
        public int Chain=>(int)v[at+19];
        public bool Safe=>v[at+20]>0;
        public int Streak=>(int)v[at+21];
        public int Surcharge(int button)=>button==(int)v[at+22]?3*Mathf.Clamp((int)v[at+23]-1,0,4):0;
        public float Progress=>Mathf.Clamp01(Age/Mathf.Max(1,Duration));
    }

    // Replicated spectator weather. Only the server picks the landing point,
    // resolves a hit and schedules the next throw. All timings are match ticks.
    [Serializable]
    public sealed class Weather
    {
        public int at,target,hit,r0,r1,charge,hot,flight,life;
        public float x,z,radius,size;
        public Vector3 Spot=>new Vector3(x,0,z);
        public int Ready(int i)=>i==0?r0:r1;
        public bool Flying(int tick)=>at>0 && tick>=at && tick<at+flight;
        public bool Patch(int tick)=>at>0 && tick>=at+flight && tick<at+flight+life;
        public bool Valid=>target>=0 && target<=1 && at>=0 && hit>=0 && hit<=4 &&
            x*x+z*z<10 && r0>=0 && r1>=0 && charge>=0 && charge<=2 && hot>=0 &&
            flight>0 && flight<=120 && life>0 && life<=240 &&
            radius>=.8f && radius<=1.4f && size>.5f && size<1.5f;
    }

    [Serializable]
    public sealed class Frame
    {
        public int phase,round,ms,winner,paused,grace,online,ready,again,fans,cheers,yes,no;
        public bool walk;
        public Weather snow;
        public bool Boosted=>snow!=null && snow.hot>Tick;
        public bool ThrowsOpen=>Playing && snow!=null && Tick<a[61]-snow.flight;
        public bool ReadyToThrow(int i)=>ThrowsOpen && Tick>=snow.Ready(i);
        public int g0,g1;
        public int Gear(int seat)=>seat==0?g0:g1;
        public bool Agreed=>(g0==0)==(g1==0);
        public bool CanStart=>ready==3 && online==3 && Agreed && phase==0;
        public float[] a;
        public Fighter Side(int i)=>new Fighter(a,i);
        public int Tick=>(int)a[0];
        public int Seconds=>Mathf.CeilToInt(a[2]/60f);
        public bool Extra=>a[3]>0;
        public Vector3 Chai=>new Vector3(a[4],0,a[5]);
        public float Frost=>a[6];
        public float ChaiTime=>a[7]/60;
        public Vector3 Ice(int i)=>new Vector3(a[56+2*i],0,a[57+2*i]);
        public bool Playing=>phase==2 && paused==0;
        public bool Valid=>a!=null && a.Length==64 && phase>=0 && phase<=3 &&
            g0>=0 && g0<=3 && g1>=0 && g1<=3 && (phase==0 || Agreed) &&
            winner>=0 && winner<=3 && a[60]==60 && a[62]==3;
    }

    public sealed class Practice
    {
#if (UNITY_ANDROID || UNITY_IOS) && !UNITY_EDITOR
        const string Lib="__Internal";
#else
        const string Lib="Akhada";
#endif
        [DllImport(Lib,CallingConvention=CallingConvention.Cdecl)] static extern void ak_init(uint seed);
        [DllImport(Lib,CallingConvention=CallingConvention.Cdecl)] static extern IntPtr ak_data();
        [DllImport(Lib,CallingConvention=CallingConvention.Cdecl)] static extern int ak_gear(int first,int second);
        [DllImport(Lib,CallingConvention=CallingConvention.Cdecl)] static extern void ak_step(float ax,float az,int ab,float bx,float bz,int bb,int cpu);
        public Frame Current { get; private set; }
        public int Seat { get; private set; }
        float elapsed;
        int queued,coach;
        IntPtr view;
        public void Start(int seat,uint seed,int round=1,int first=0,int second=0,bool warmup=false)
        {
            Seat=seat;
            Current=new Frame{a=new float[64],phase=1,round=round,ms=3200,ready=3,online=3};
            Current.g0=first;Current.g1=second;
            elapsed=0;queued=0;coach=warmup?4:0;
            ak_init(seed);
            if(ak_gear(first,second)!=1)throw new ArgumentException("Invalid pairing of weapons");
            view=ak_data();
            Marshal.Copy(view,Current.a,0,64);
            if(!Current.Valid)throw new InvalidOperationException("Unexpected native match format");
        }
        public void Update(float delta,Vector2 dir,int button)
        {
            Frame f=Current;
            if(f==null || f.phase==3)return;
            delta=Mathf.Clamp(delta,0,.15f);
            if(f.phase==1){
                elapsed+=delta;
                f.ms=Mathf.Max(0,Mathf.CeilToInt((3.2f-elapsed)*1000));
                if(f.ms==0){f.phase=2;elapsed=0;}
                return;
            }
            if(button!=0)queued=button;
            elapsed+=delta;
            while(elapsed>=1f/60){
                if(Seat==0)ak_step(dir.x,dir.y,queued,0,0,0,2|coach);
                else ak_step(0,0,0,dir.x,dir.y,queued,1|coach);
                queued=0;elapsed-=1f/60;
            }
            Marshal.Copy(view,f.a,0,64);
            f.winner=(int)f.a[1];
            if(f.winner!=0)f.phase=3;
        }
    }
}
