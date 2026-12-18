using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.EnhancedTouch;
using Contact=UnityEngine.InputSystem.EnhancedTouch.Touch;
using Phase=UnityEngine.InputSystem.TouchPhase;

namespace Brrcade
{
    sealed class Hands
    {
        public struct Point {
            public int id;
            public Vector2 at,start,delta;
            public bool began,ended;
        }
        public readonly Point[] points=new Point[12];
        public int Count{get;private set;}
        public bool Closed{get;private set;}
        public bool Back{get;private set;}
        public Vector2 Keys{get;private set;}
        public int Attack{get;private set;}
        public float Wheel{get;private set;}
        public bool Enter{get;private set;}
        public bool Erase{get;private set;}
        public char Letter{get;private set;}
        public float Scale{get;private set;}
        public float Width{get;private set;}
        public const float Height=900;
        public Rect Area{get;private set;}
        public int PixelsWide{get;private set;}
        public int PixelsTall{get;private set;}
#if UNITY_EDITOR_WIN || (BRRCADE_QA && UNITY_STANDALONE_WIN)
        public int TestWidth,TestHeight;
        public Rect TestSafeArea;
#endif
        public Vector2 ToScreen(Vector2 p)=>new Vector2(Area.xMin+p.x*Scale,Area.yMax-p.y*Scale);
        Vector2 Unit(Vector2 p)=>new Vector2((p.x-Area.xMin)/Scale,(Area.yMax-p.y)/Scale);
        Vector2 Delta(Vector2 p)=>new Vector2(p.x/Scale,-p.y/Scale);
        Vector2 mouseStart,mousePrev;
        bool mouseActive;
        public void Block(){Closed=true;}
        public void Begin(){
            var safe=Screen.safeArea;
            PixelsWide=Screen.width;PixelsTall=Screen.height;
#if UNITY_EDITOR_WIN || (BRRCADE_QA && UNITY_STANDALONE_WIN)
            if(TestWidth>0 && TestHeight>0){
                PixelsWide=TestWidth;PixelsTall=TestHeight;safe=TestSafeArea;
            }
#endif
            if(safe.width<1 || safe.height<1)safe=new Rect(0,0,PixelsWide,PixelsTall);
            Scale=Mathf.Max(.01f,Mathf.Min(safe.width/1500f,safe.height/Height));
            Width=Mathf.Clamp(safe.width/Scale,1500,2220);
            Area=new Rect(safe.center.x-Scale*Width*.5f,safe.center.y-Scale*Height*.5f,Scale*Width,Scale*Height);
            Count=0;Closed=Back=Enter=Erase=false;Letter='\0';Wheel=0;
            Keys=Vector2.zero;Attack=0;
        }
        public void Add(int id,Vector2 p,Vector2 start,Vector2 delta,bool began,bool ended){
            if(Count<points.Length)points[Count++]=new Point{id=id,at=p,start=start,delta=delta,began=began,ended=ended};
        }
        public void Read()
        {
            var contacts=Contact.activeTouches;
            foreach(var pt in contacts){
                if(pt.phase==Phase.Canceled)continue;
                Add(pt.touchId,Unit(pt.screenPosition),Unit(pt.startScreenPosition),Delta(pt.delta),pt.phase==Phase.Began,pt.phase==Phase.Ended);
            }
            var mouse=Mouse.current;
            if(contacts.Count==0 && mouse!=null){
                var at=Unit(mouse.position.ReadValue());
                bool down=mouse.leftButton.wasPressedThisFrame;
                bool up=mouse.leftButton.wasReleasedThisFrame;
                if(down){mouseStart=mousePrev=at;mouseActive=true;}
                if(mouseActive){
                    Add(-1,at,mouseStart,at-mousePrev,down,up);
                    mousePrev=at;
                    if(up || !mouse.leftButton.isPressed)mouseActive=false;
                }
                Wheel=mouse.scroll.ReadValue().y;
            }else mouseActive=false;
            var k=Keyboard.current;
            if(k==null)return;
            Back=k.escapeKey.wasPressedThisFrame;
            Enter=k.enterKey.wasPressedThisFrame || k.numpadEnterKey.wasPressedThisFrame;
            Erase=k.backspaceKey.wasPressedThisFrame;
            int x=(k.dKey.isPressed || k.rightArrowKey.isPressed?1:0)-(k.aKey.isPressed || k.leftArrowKey.isPressed?1:0);
            int y=(k.wKey.isPressed || k.upArrowKey.isPressed?1:0)-(k.sKey.isPressed || k.downArrowKey.isPressed?1:0);
            Keys=new Vector2(x,y).normalized;
            Attack=k.jKey.wasPressedThisFrame?1:k.kKey.wasPressedThisFrame?2:k.lKey.wasPressedThisFrame?3:
                k.spaceKey.wasPressedThisFrame || k.iKey.wasPressedThisFrame?4:0;
            if(k.anyKey.wasPressedThisFrame){
                for(int c=0;c<26;c++)if(k[(Key)((int)Key.A+c)].wasPressedThisFrame)Letter=(char)('A'+c);
                for(int c=2;c<=9;c++)if(k[(Key)((int)Key.Digit1+c-1)].wasPressedThisFrame)Letter=(char)('0'+c);
            }
        }
        public bool Tap(Rect r,out bool held,bool enabled=true,float pad=0){
            held=false;
            if(Closed || !enabled)return false;
            r.xMin-=pad;r.yMin-=pad;r.xMax+=pad;r.yMax+=pad;
            for(int i=0;i<Count;i++){
                var p=points[i];
                if(!r.Contains(p.start) || !r.Contains(p.at))continue;
                if(p.ended && (p.at-p.start).sqrMagnitude<65*65){Closed=true;return true;}
                held=!p.ended;
            }
            return false;
        }
        public int Fingers(Rect zone,out Point a,out Point b,out float zoom,out float degrees){
            zoom=1;degrees=0;
            a=b=default;
            if(Closed)return 0;
            int n=0;
            for(int i=0;i<Count;i++){
                var p=points[i];
                if(!zone.Contains(p.start) || p.ended)continue;
                if(n++==0)a=p;else {b=p;break;}
            }
            if(n>1 && !a.began && !b.began){
                var now=b.at-a.at;
                var old=now+a.delta-b.delta;
                if(old.sqrMagnitude>900 && now.sqrMagnitude>900){
                    zoom=now.magnitude/old.magnitude;
                    degrees=Vector2.SignedAngle(old,now);
                }
            }
            return n;
        }
    }
}
