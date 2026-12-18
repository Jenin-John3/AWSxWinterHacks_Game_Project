using System;
using UnityEngine;

namespace Brrcade
{
    internal enum Cue { Tap, Pop, Entry, Tick, Bell, Swish, Punch, Kick, Catch, Block, Slam, Storm, End, Crowd, Error, Cut, Reap, Point, Splat, Chai }
    sealed class SoundRig : IDisposable
    {
        readonly AudioSource music,percussion;
        readonly AudioSource[] players=new AudioSource[9];
        readonly AudioClip[] cues;
        int next;
        float duck;
        public bool Music,Effects,Haptics;
#if UNITY_EDITOR_WIN || (BRRCADE_QA && UNITY_STANDALONE_WIN)
        public static event Action<Cue,float,float> Heard;
#endif
#if UNITY_ANDROID && !UNITY_EDITOR
        AndroidJavaObject activity;
        float lastBuzz;
#endif
        public SoundRig(Transform parent){
            parent.gameObject.AddComponent<AudioListener>();
            var names=Enum.GetNames(typeof(Cue));
            cues=new AudioClip[names.Length];
            for(int i=0;i<cues.Length;i++)cues[i]=Resources.Load<AudioClip>("Sound/"+names[i]);
            AudioSource Source(){
                var s=parent.gameObject.AddComponent<AudioSource>();
                s.playOnAwake=false;s.spatialBlend=0;s.bypassReverbZones=true;
                return s;
            }
            AudioSource Bed(string name){
                var s=Source();s.clip=Resources.Load<AudioClip>("Sound/"+name);
                s.loop=true;s.priority=78;s.volume=0;return s;
            }
            for(int i=0;i<players.Length;i++)players[i]=Source();
            music=Bed("SnowMarket");percussion=Bed("Dhol");
            double start=AudioSettings.dspTime+.22;
            if(music.clip)music.PlayScheduled(start);
            if(percussion.clip)percussion.PlayScheduled(start);
#if UNITY_ANDROID && !UNITY_EDITOR
            try{
                using var player=new AndroidJavaClass("com.unity3d.player.UnityPlayer");
                activity=player.GetStatic<AndroidJavaObject>("currentActivity");
            }catch(AndroidJavaException){activity=null;}
#endif
        }
        public void Tick(float dt,bool fight,bool soft){
            duck=Mathf.Max(0,duck-dt*2.4f);
            float bed=Music?(soft?.13f:1-duck*.65f):0;
            music.volume=Mathf.MoveTowards(music.volume,bed*(fight?.25f:.50f),dt*2.15f);
            percussion.volume=Mathf.MoveTowards(percussion.volume,bed*(fight?.55f:.14f),dt*2.7f);
        }
        public void Play(Cue item){
            if(!Effects || !cues[(int)item])return;
            var voice=players[next++%players.Length];
            bool big=item==Cue.Slam || item==Cue.End || item==Cue.Bell;
            if(big)duck=1;
            voice.clip=cues[(int)item];
            voice.volume=item switch {
                Cue.Bell=>.40f,Cue.Cut or Cue.Reap or Cue.Point=>.59f,
                Cue.Chai=>.36f,Cue.Splat=>.54f,Cue.Tap or Cue.Pop=>.42f,Cue.Crowd=>.39f,Cue.Swish or Cue.Tick=>.36f,Cue.Slam=>.87f,_=>.69f
            };
            voice.pitch=(item==Cue.Punch || item==Cue.Slam || item==Cue.Kick)?1+.024f*((next%5)-2):1;
            voice.Play();
#if UNITY_EDITOR_WIN || (BRRCADE_QA && UNITY_STANDALONE_WIN)
            Heard?.Invoke(item,voice.volume,voice.pitch);
#endif
        }
        public void Rumble(int intensity){
#if UNITY_ANDROID && !UNITY_EDITOR
            if(!Haptics || activity==null || Time.realtimeSinceStartup-lastBuzz<.066f)return;
            lastBuzz=Time.realtimeSinceStartup;
            int value=intensity>=3?0:intensity>=2?3:1;
            var target=activity;
            try{
                target.Call("runOnUiThread",new AndroidJavaRunnable(()=>{
                    try{
                        using var window=target.Call<AndroidJavaObject>("getWindow");
                        using var view=window.Call<AndroidJavaObject>("getDecorView");
                        view.Call<bool>("performHapticFeedback",value);
                    }catch(Exception){/* Device may not support haptics or the activity has closed. */}
                }));
            }catch(AndroidJavaException){activity.Dispose();activity=null;}
#endif
        }
        public void Dispose(){
#if UNITY_ANDROID && !UNITY_EDITOR
            activity?.Dispose();activity=null;
#endif
        }
    }
}
