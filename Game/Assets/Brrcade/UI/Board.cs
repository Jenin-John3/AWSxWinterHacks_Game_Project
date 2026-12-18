using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace Brrcade
{
    public static class Paint
    {
        public static readonly Color
            Night=RGB(0x091c34),Dark=RGB(0x0b2441),Card=RGB(0x123555),Deep=RGB(0x081729),
            Sky=RGB(0x4de4fa),Frost=RGB(0xb3eafa),Line=RGB(0x356589),Blue=RGB(0x18638d),
            Gold=RGB(0xffc044),Sun=RGB(0xffda69),Honey=RGB(0xfe9e26),Fire=RGB(0xe44727),
            Red=RGB(0xff6249),Mint=RGB(0x69efbb),Paper=RGB(0xfffaf0),Dull=RGB(0xb8d5e5),White=Color.white;
        public static Color RGB(uint v)=>new Color32((byte)(v>>16),(byte)(v>>8),(byte)v,255);
        public static Color Alpha(Color c,float a){c.a*=a;return c;}
    }
    public enum Face { Copy, Bold, Sport, Title, Round }
    public enum Align { Left, Mid, Right }
    public enum Dye { Sun, Ice, Ink, Fire, Plain }
    sealed class Board
    {
        readonly Hands hands;
        readonly Canvas canvas;
        readonly RectTransform layer;
        readonly List<Print> art=new List<Print>(150);
        readonly List<Text> type=new List<Text>(56);
        readonly Dictionary<string,Texture2D> gallery=new Dictionary<string,Texture2D>();
        readonly Font[] faces=new Font[5];
        int items,letters,depth,oldItems,oldLetters;
        public float W=>hands.Width;
        public float C=>hands.Width*.5f;
        public float Y;
        public bool Clicked;
        public bool Off;
        public float Time;
        public float Opacity=1;
        public Board(Transform parent,Hands input)
        {
            hands=input;
            var go=new GameObject("Brrcade interface",typeof(RectTransform),typeof(Canvas));
            go.transform.SetParent(parent,false);
            go.layer=5;
            canvas=go.GetComponent<Canvas>();
            canvas.renderMode=RenderMode.ScreenSpaceOverlay;
            canvas.pixelPerfect=false;canvas.sortingOrder=100;
            layer=new GameObject("Safe area",typeof(RectTransform)).GetComponent<RectTransform>();
            layer.gameObject.layer=5;layer.SetParent(go.transform,false);
            layer.anchorMin=layer.anchorMax=layer.pivot=Vector2.up;
            string[] fonts={"Barlow-SemiBold","Barlow-Bold","Barlow-ExtraBoldItalic","BarlowCondensed-ExtraBoldItalic","LilitaOne-Regular"};
            for(int i=0;i<fonts.Length;i++){
                faces[i]=Resources.Load<Font>("Fonts/"+fonts[i]);
                if(!faces[i])throw new System.InvalidOperationException("Missing typeface "+fonts[i]);
            }
        }
#if UNITY_EDITOR_WIN || (BRRCADE_QA && UNITY_STANDALONE_WIN)
        public void RenderInto(Camera target){
            canvas.renderMode=RenderMode.ScreenSpaceCamera;
            canvas.worldCamera=target;canvas.planeDistance=2;
        }
#endif
        public void Begin(float t)
        {
            Time=t;items=letters=depth=0;Off=Clicked=false;Y=0;Opacity=1;
            if(canvas.scaleFactor!=hands.Scale)canvas.scaleFactor=hands.Scale;
            var pos=new Vector2(hands.Area.xMin,hands.Area.yMax-hands.PixelsTall)/hands.Scale;
            if(layer.anchoredPosition!=pos)layer.anchoredPosition=pos;
            var size=new Vector2(W,900);
            if(layer.sizeDelta!=size)layer.sizeDelta=size;
        }
        public void End(){
            for(int i=items;i<oldItems;i++)art[i].gameObject.SetActive(false);
            for(int i=letters;i<oldLetters;i++)type[i].gameObject.SetActive(false);
            oldItems=items;oldLetters=letters;
        }
        T Make<T>(string name) where T:Graphic{
            var g=new GameObject(name,typeof(RectTransform),typeof(CanvasRenderer));
            g.layer=5;
            var rt=g.GetComponent<RectTransform>();
            rt.SetParent(layer,false);rt.anchorMin=rt.anchorMax=rt.pivot=Vector2.up;
            var graphic=g.AddComponent<T>();graphic.raycastTarget=false;
            return graphic;
        }
        void Lay(Graphic graphic,float x,float y,float w,float h,float angle=0)
        {
            if(!graphic.gameObject.activeSelf)graphic.gameObject.SetActive(true);
            var r=graphic.rectTransform;
            if(r.GetSiblingIndex()!=depth)r.SetSiblingIndex(depth);
            depth++;
            Vector2 size=new Vector2(w,h),pos=new Vector2(x,-y-Y);
            if(r.sizeDelta!=size)r.sizeDelta=size;
            if(r.anchoredPosition!=pos)r.anchoredPosition=pos;
            var q=angle==0?Quaternion.identity:Quaternion.Euler(0,0,angle);
            if(r.localRotation!=q)r.localRotation=q;
        }
        void Shape(float x,float y,float w,float h,Color c,Color end,float radius,float lean,float outline,Texture tex){
            if(w<.03f || h<.03f || c.a+end.a<=0 || Opacity<.001f)return;
            if(items>=art.Count)art.Add(Make<Print>("Ink"));
            var p=art[items++];
            Lay(p,x,y,w,h);
            p.Style(Paint.Alpha(c,Opacity),Paint.Alpha(end,Opacity),radius,lean,outline,tex);
        }
        public void Box(float x,float y,float w,float h,Color c,float r=0,float lean=0,float edge=0)
            =>Shape(x,y,w,h,c,c,r,lean,edge,null);
        public void Fade(float x,float y,float w,float h,Color a,Color b,float r=0,float lean=0)
            =>Shape(x,y,w,h,a,b,r,lean,0,null);
        public void Dot(float x,float y,float d,Color c,float line=0)=>Box(x-d*.5f,y-d*.5f,d,d,c,d*.5f,0,line);
        public void Cover(Color color)=>Box(-W,-900,W*3,2700,color);
        public void Label(string s,float x,float y,float w,int size,Color color,Face face=Face.Bold,Align align=Align.Left,float height=0)
        {
            if(string.IsNullOrEmpty(s) || Opacity<.001f || color.a<=0 || w<2)return;
            if(letters>=type.Count){
                var txt=Make<Text>("Type");
                txt.verticalOverflow=VerticalWrapMode.Overflow;
                txt.horizontalOverflow=HorizontalWrapMode.Overflow;
                txt.supportRichText=false;txt.alignByGeometry=false;
                type.Add(txt);
            }
            var l=type[letters++];
            var font=faces[(int)face];
            TextAnchor pivot=align==Align.Mid?TextAnchor.MiddleCenter:align==Align.Left?TextAnchor.MiddleLeft:TextAnchor.MiddleRight;
            if(l.font!=font)l.font=font;
            if(l.alignment!=pivot)l.alignment=pivot;
            if(l.fontSize!=size)l.fontSize=size;
            if(l.text!=s)l.text=s;
            l.color=Paint.Alpha(color,Opacity);
            float h=height>0?height:size*1.58f;
            Lay(l,x,y-.5f*h,w,h);
        }
        public void Mid(string s,float x,float y,int size,Color c,Face face=Face.Bold,float w=380)=>Label(s,x-w*.5f,y,w,size,c,face,Align.Mid);
        public void Pic(string name,float x,float y,float w,float h,Color? color=null){
            if(!gallery.TryGetValue(name,out var tex)){
                gallery[name]=tex=Resources.Load<Texture2D>("Ink/"+name);
                if(!tex)throw new System.InvalidOperationException("Missing pictogram "+name);
            }
            Color c=color??Color.white;
            Shape(x,y,w,h,c,c,0,0,0,tex);
        }
        public void Icon(string name,float x,float y,float size,Color c)=>Pic(name,x-size*.5f,y-size*.5f,size,size,c);
        public bool Press(float x,float y,float w,float h,out bool held,bool available=true,float pad=0){
            bool ok=hands.Tap(new Rect(x,y+Y,w,h),out held,available && !Off,pad);
            if(ok)Clicked=true;
            return ok;
        }
        public bool Button(float x,float y,float w,float h,string caption,string icon=null,Dye dye=Dye.Sun,bool active=true,int font=34,bool arrow=false)
        {
            bool tap=Press(x,y,w,h,out bool down,active,2);
            Color c=Paint.Night;
            var top=Paint.Sun;var bottom=Paint.Gold;var lip=Paint.Fire;
            switch(dye){
                case Dye.Ice:top=Color.white;bottom=Paint.Frost;lip=Paint.Blue;break;
                case Dye.Ink:top=Paint.Card;bottom=Paint.Dark;lip=Paint.Deep;c=Paint.Paper;break;
                case Dye.Fire:top=Paint.Red;bottom=Paint.RGB(0xe93726);lip=Paint.RGB(0x94253a);c=Color.white;break;
                case Dye.Plain:top=bottom=lip=Color.clear;c=Paint.Paper;break;
            }
            if(!active){top=bottom=Paint.RGB(0x284562);lip=Paint.Dark;c=Paint.RGB(0x95aec2);}
            float r=Mathf.Min(24,h*.25f),lean=h*.052f,press=down?6:0;
            if(dye!=Dye.Plain){
                Box(x-4,y+4,w+8,h+8,Paint.Alpha(Paint.Deep,.94f),r+5,lean);
                Box(x,y+7,w,h,lip,r,lean);
                Fade(x,y+press,w,h,top,bottom,r,lean);
                Box(x+2,y+press+2,w-4,h-4,Paint.Alpha(Color.white,active?.23f:.08f),r-1,lean,2);
            }
            float cy=y+h*.49f+press;
            float artSize=Mathf.Min(h*.53f,font*1.35f);
            if(icon!=null)Icon(icon,x+(arrow?h*.54f:h*.48f),cy,artSize,c);
            if(arrow)Icon("Arrow",x+w-h*.44f,cy,artSize*.78f,c);
            float left=icon!=null?h*.83f:6;
            float right=arrow?h*.74f:6;
            Label(caption,x+left,cy+1,w-left-right,font,c,Face.Sport,arrow?Align.Left:Align.Mid);
            return tap;
        }
        public bool Tile(string icon,float x,float y,float d=77,bool lit=false,bool active=true)
        {
            bool tap=Press(x-d/2,y-d/2,d,d,out bool down,active,4);
            float r=d*.31f;
            Box(x-d/2-2,y-d/2+3,d+4,d+4,Paint.Alpha(Paint.Deep,.92f),r+2);
            float dy=down?4:0;
            Box(x-d/2,y-d/2+dy,d,d,lit?Paint.Sun:Paint.Dark,r);
            Box(x-d/2,y-d/2+dy,d,d,lit?Paint.Gold:Paint.Line,r,0,2.5f);
            Icon(icon,x,y+dy,d*.55f,lit?Paint.Dark:active?Paint.Paper:Paint.Line);
            return tap;
        }
    }
}
