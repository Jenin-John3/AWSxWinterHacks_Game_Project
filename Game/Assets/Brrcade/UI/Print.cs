using UnityEngine;
using UnityEngine.UI;

namespace Brrcade
{
    // A tiny retained vector renderer for our cut-paper scorecards, controls
    // and pictograms. All shapes are made in canvas space with a 1 px fringe.
    public sealed class Print : MaskableGraphic
    {
        static readonly Vector2[] unit=MakeUnit();
        float corner,slant,border;
        Texture image;
        Color finish;
        public override Texture mainTexture=>image?image:s_WhiteTexture;
        public void Style(Color a,Color b,float r,float lean,float outline,Texture tex){
            color=a;
            bool geometry=corner!=r || slant!=lean || border!=outline || finish!=b || (bool)image!=(bool)tex;
            if(image!=tex){image=tex;SetMaterialDirty();}
            if(geometry){finish=b;corner=r;slant=lean;border=outline;SetVerticesDirty();}
        }
        const int Steps=12,Size=4*(Steps+1);
        static Vector2[] MakeUnit(){
            var v=new Vector2[Size];
            for(int i=0;i<Size;i++){
                float a=(i/(Steps+1)+(i%(Steps+1))/(float)Steps)*Mathf.PI*.5f;
                v[i]=new Vector2(Mathf.Cos(a),Mathf.Sin(a));
            }
            return v;
        }
        protected override void OnPopulateMesh(VertexHelper h)
        {
            h.Clear();
            var rect=rectTransform.rect;
            float w=rect.width,ht=rect.height;
            if(w<=0 || ht<=0)return;
            if(image || (corner<=0 && border<=0)){
                h.AddVert(new Vector3(rect.xMin-slant,rect.yMin),finish,new Vector2(0,0));
                h.AddVert(new Vector3(rect.xMin+slant,rect.yMax),color,new Vector2(0,1));
                h.AddVert(new Vector3(rect.xMax+slant,rect.yMax),color,new Vector2(1,1));
                h.AddVert(new Vector3(rect.xMax-slant,rect.yMin),finish,new Vector2(1,0));
                h.AddTriangle(0,1,2);h.AddTriangle(0,2,3);
                return;
            }
            float r=Mathf.Min(Mathf.Min(w,ht)*.5f,corner);
            float smooth=Mathf.Clamp(1.15f/Mathf.Max(.3f,canvas?canvas.scaleFactor:1),.63f,2.6f);
            float inner=Mathf.Min(border,Mathf.Min(w,ht)*.49f);
            bool hollow=inner>0;
            if(!hollow)h.AddVert(rect.center,Color.Lerp(color,finish,.5f),Vector2.zero);
            int skip=r<6?6:r<39?3:1;
            int slot=Steps/skip+1,n=4*slot;
            int rings=hollow?4:2;
            for(int i=0;i<n;i++){
                int q=i/slot;
                var dir=unit[q*(Steps+1)+i%slot*skip];
                for(int j=0;j<rings;j++){
                    float inset=j==0?-smooth:j==1?0:j==2?inner:inner+smooth;
                    float rr=Mathf.Max(0,r-inset);
                    float x=(q==0 || q==3?rect.xMax-rr-inset:rect.xMin+rr+inset)+rr*dir.x;
                    float y=(q<2?rect.yMax-rr-inset:rect.yMin+rr+inset)+rr*dir.y;
                    float u=(y-rect.yMin)/ht;
                    Color c=Color.Lerp(finish,color,u);
                    if(j==0 || j==3)c.a=0;
                    h.AddVert(new Vector3(x+slant*(2*u-1),y),c,Vector2.zero);
                }
                int first=(hollow?0:1)+i*rings;
                int next=(hollow?0:1)+((i+1)%n)*rings;
                for(int j=0;j<rings-1;j++){
                    h.AddTriangle(first+j,next+j,next+j+1);
                    h.AddTriangle(first+j,next+j+1,first+j+1);
                }
                if(!hollow)h.AddTriangle(0,first+1,next+1);
            }
        }
    }
}
