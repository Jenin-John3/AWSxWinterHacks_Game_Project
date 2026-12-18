using UnityEngine;
using static UnityEngine.Mathf;

namespace Brrcade
{
    // Motion feedback only. Never write to Frame, advance combat, award a hit
    // or move an anchor. The referee still sees just two axes and a button.
    public sealed class Footwork
    {
        struct Sample { public Vector3 axis;public float at; }
        readonly Sample[] trail=new Sample[32];
        int index,count,local=-1,wind;
        float now,lag,pressed;
        public bool Owns(int seat)=>seat==local;
        public void Clear(){count=index=wind=0;local=-1;}
        public void Read(int seat,Vector2 input,int button,float time,float delay){
            if(local!=seat || time<now || time-now>.2f)Clear();
            local=seat;now=time;lag=Clamp(delay,.018f,.122f);
            if(button>0){wind=button;pressed=time;}
            index=(index+1)%trail.Length;
            trail[index]=new Sample{at=time,axis=new Vector3(input.x,0,input.y)};
            count=Min(count+1,trail.Length);
        }
        public float WindUp(int seat,out int hand){
            hand=wind;
            return local==seat && wind>0?1-SmoothStep(0,1,InverseLerp(lag,lag+.068f,now-pressed)):0;
        }
        Vector3 Direction(float time){
            for(int k=0;k<count;k++){
                var sample=trail[(index+trail.Length-k)%trail.Length];
                if(sample.at<=time+.00001f)return sample.axis;
            }
            return Vector3.zero;
        }
        public Vector3 Preview(Frame f,int seat,float age,out Vector3 velocity){
            var p=f.Side(seat);
            var start=p.Position;
            velocity=p.Velocity;
            if(!f.Playing || age>.20f || local<0 || p.Action!=Move.Free && p.Action!=Move.Guard)return start;
            Vector3 desired=start;
            if(seat!=local){
                // Fill gaps between successive 20 Hz snapshots. Stop extrapolating
                // after a missing packet and never extrapolate a throw or a hit.
                desired+=velocity*Clamp(age,0,.05f);
            }else{
                // Replay just enough recent stick history to cover normal transit.
                // The constants are the grounded motor in Akhada.cpp. Phase,
                // guard breaks and damage come solely from the next snapshot.
                float horizon=Min(.148f,lag+Clamp(age,0,.05f))*60;
                int steps=Max(1,CeilToInt(horizon));
                for(int k=steps-1;k>=0;k--){
                    var dir=Direction(now-k/60f);
                    float amount=dir.magnitude;
                    bool back=Vector3.Dot(dir,p.Forward)<-.46f && p.Energy>2;
                    float speed=back?2.36f:amount>.82f && p.Energy>5?4.28f:3.10f;
                    float gain=p.Ice?(amount<.08f?.147f:.111f):(amount<.08f?.58f:.46f);
                    velocity=Vector3.Lerp(velocity,dir*speed,gain);
                    desired+=velocity*(Min(1,horizon-k)/60);
                }
            }
            // Keep the correction small and on this side of the opponent.
            var other=f.Side(1-seat).Position;
            var towards=other-start;
            var shift=Vector3.ClampMagnitude(desired-start,.43f);
            float over=Vector3.Dot(shift,towards.normalized)-Max(0,(towards.magnitude-1.01f)*.5f);
            if(over>0)shift-=towards.normalized*over;
            return Vector3.ClampMagnitude(start+shift,3);
        }
    }
}
