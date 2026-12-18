using UnityEngine;
using static UnityEngine.Mathf;

namespace Brrcade
{
    sealed class Stands
    {
        sealed class Fan
        {
            public Transform root,body,head,left,right,eyes;
            public Vector3 seat;
            public Quaternion face;
            public Figure figure;
            public float delay,pace;
            public bool flag;
            public int guest;
        }
        readonly Fan[] spectators=new Fan[12];
        readonly GameObject gallery;
        public void Show(bool show){if(gallery.activeSelf!=show)gallery.SetActive(show);}
        float shock,ovation,boo;
        int lastGuests=-1;
        public Stands(Transform parent)
        {
            gallery=new GameObject("Snow bank");gallery.transform.SetParent(parent,false);
            string[] names={"Pip","Golu","Nim","Pip","Golu","Umpa","Golu","Pip","Golu","Pip","Umpa","Nim"};
            float[] angles={-14,14,-51,51,-91,91,-122,122,-147,147,-171,171};
            for(int i=0;i<spectators.Length;i++){
                float a=angles[i];
                var model=new Figure(names[i],gallery.transform);
                var f=spectators[i]=new Fan{
                    root=model.Root,body=model["Body"],head=model["Head"],left=model["HandL"],right=model["HandR"],eyes=model["Eyes"],
                    figure=model,flag=names[i]=="Nim",guest=i,
                    seat=Quaternion.Euler(0,a,0)*Vector3.forward*3.898f-Vector3.up*.077f,
                    face=Quaternion.Euler(0,a+180,0),pace=3.1f+(i*31%13)*.178f,delay=(i*53%17)*.31f
                };
                f.root.localScale=Vector3.one*.77f;
                f.root.localPosition=f.seat;f.root.localRotation=f.face;
            }
        }
        public Vector3 TossFrom(int target)=>spectators[4+target].seat+Vector3.up*.67f;
        public void Hit(bool big){shock=big?1f:.44f;}
        public void Cheer(){ovation=1;}
        public void Miss(){boo=.83f;}
        public void Draw(float time,float dt,Vector3 focus,int guests,bool finish,bool windup,bool economy,int thrower=-1,float flight=0)
        {
            float excite=Max(ovation,finish?.84f:0);
            shock=Max(0,shock-1.85f*dt);ovation=Max(0,ovation-.88f*dt);boo=Max(0,boo-1.72f*dt);
            if(economy && Time.frameCount%2==0 && lastGuests==guests && shock<=0)return;
            for(int i=0;i<spectators.Length;i++){
                var f=spectators[i];
                bool fan=f.guest<guests;
                bool visible=i<6 || fan;
                if(f.root.gameObject.activeSelf!=visible)f.root.gameObject.SetActive(visible);
                if(!visible)continue;
                if(lastGuests!=guests)f.figure.Light(fan?.14f:0,fan?new Color(1.06f,1.06f,1.17f):Color.white);
                float t=time*f.pace+f.delay;
                float wave=Sin(1.52f*t);
                float jump=Max(0,Sin(t*2.15f));
                float nervous=windup && i%3!=1?1:0;
                float cheer=Max(excite,fan?.26f:0);
                float bump=Sin(PI*Clamp01(shock*(1.09f+f.delay*.02f)));
                float bounce=(.016f+.018f*Abs(wave))*(1-nervous)+jump*(cheer*.19f+(f.flag?.027f:0))+.155f*bump;
                f.root.localPosition=f.seat+Vector3.up*bounce;
                var local=Quaternion.Inverse(f.face)*(focus-f.seat);
                float follow=Clamp(Atan2(local.x,Max(.51f,local.z))*Rad2Deg,-49,49);
                float tilt=wave*(cheer*7+3);
                f.root.localRotation=f.face*Quaternion.Euler(0,follow*.52f,0);
                f.body.localRotation=Quaternion.Euler(Sin(t)*4+nervous*10-bump*(i%4==0?58:22),0,tilt);
                f.head.localRotation=Quaternion.Euler(-7+4*wave-bump*12,follow*.39f+Sin(t*4)*boo*31,tilt*-1.27f);
                f.eyes.localScale=new Vector3(1,Repeat(time+f.delay,3.91f+i*.06f)<.09f || nervous>.5f?.091f:1,1);
                float clap=Abs(Sin(t*2.4f));
                float hands=cheer*(77+wave*23)+nervous*86+bump*72+8*wave;
                if(thrower>=0 && i==4+thrower){
                    float followThrough=1-SmoothStep(0,1,Clamp01(flight*2.75f));
                    hands=Lerp(hands,137,followThrough);
                    f.body.localRotation*=Quaternion.Euler(followThrough*24,0,0);
                }
                float inside=clap*28*(1-cheer);
                f.left.localRotation=Quaternion.Euler(-hands,inside,-hands*.52f);
                f.right.localRotation=Quaternion.Euler(-hands,-inside,hands*.52f+(f.flag?31*wave:0));
            }
            lastGuests=guests;
        }
    }
}
