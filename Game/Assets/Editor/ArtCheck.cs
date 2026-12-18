using System.IO;
using UnityEditor;
using UnityEngine;
using Brrcade;

namespace Heisenet.Editor
{
    public static class ArtCheck
    {
        public static void Render()
        {
            string path=Path.GetFullPath("../Builds/Studio");
            Directory.CreateDirectory(path);
            var root=new GameObject("Studio").transform;
            var cam=new GameObject("Camera").AddComponent<Camera>();
            cam.transform.SetParent(root,false);cam.clearFlags=CameraClearFlags.SolidColor;
            cam.backgroundColor=new Color32(24,48,76,255);cam.allowHDR=false;
            var image=new RenderTexture(1440,810,24,RenderTextureFormat.ARGB32);
            image.antiAliasing=4;
            image.Create();cam.targetTexture=image;
            var tex=new Texture2D(image.width,image.height,TextureFormat.RGB24,false);
            void Still(string name,Vector3 eye,Vector3 look,float fov){
                // A batch invocation has one editor frame. Force skinning
                // for each snapshot instead of reusing the first GPU result.
                foreach(var skin in root.GetComponentsInChildren<SkinnedMeshRenderer>()){
                    var view=skin.transform.Find("Snapshot");
                    if(!view){
                        view=new GameObject("Snapshot").transform;view.SetParent(skin.transform,false);
                        view.gameObject.AddComponent<MeshFilter>().sharedMesh=new Mesh();
                        view.gameObject.AddComponent<MeshRenderer>().sharedMaterial=skin.sharedMaterial;
                    }
                    skin.BakeMesh(view.GetComponent<MeshFilter>().sharedMesh);
                    skin.enabled=false;
                }
                cam.transform.position=eye;cam.transform.LookAt(look);cam.fieldOfView=fov;
                cam.Render();var old=RenderTexture.active;RenderTexture.active=image;
                tex.ReadPixels(new Rect(0,0,image.width,image.height),0,0);tex.Apply();
                File.WriteAllBytes(Path.Combine(path,name+".png"),tex.EncodeToPNG());
                RenderTexture.active=old;
            }
            var left=new Wrestler(root,false);var right=new Wrestler(root,true);
            left.Root.localPosition=new Vector3(.93f,0,0);left.Root.localRotation=Quaternion.Euler(0,-23,0);
            right.Root.localPosition=new Vector3(-.93f,0,0);right.Root.localRotation=Quaternion.Euler(0,23,0);
            left.Display(2.24f);right.Display(2.24f);
            Still("Lineup",new Vector3(0,1.59f,5.2f),Vector3.up*1.19f,29);
            for(int g=1;g<=3;g++){
                left.Display(2.24f,0,g);right.Display(2.24f,0,g);
                Still(Gear.Icons[g]+"Lineup",new Vector3(0,1.59f,5.2f),Vector3.up*1.19f,30);
            }
            var ring=new Figure("Akhada",root);
            string[] names={"Pip","Golu","Nim","Umpa"};
            for(int i=0;i<6;i++){
                var f=new Figure(names[i%4],root);
                f.Root.localPosition=Quaternion.Euler(0,-80+i*32,0)*Vector3.forward*3.898f-Vector3.up*.077f;
                f.Root.localScale=Vector3.one*.77f;
                f.Root.localRotation=Quaternion.Euler(0,100+i*32,0);
            }
            var practice=new Practice();practice.Start(0,3139);
            var frame=practice.Current;
            frame.phase=2;
            for(int i=0;i<2;i++)(i==0?left:right).Play(frame,i,2.2f,1f/60,0);
            Still("Court",new Vector3(0,5.3f,-6.9f),Vector3.up*.28f,55);
            void Set(int a,int b,int age,int length,float dist){
                frame.a[8]=-dist/2;frame.a[32]=dist/2;
                frame.a[16]=a;frame.a[40]=b;frame.a[17]=frame.a[41]=age;
                frame.a[18]=frame.a[42]=length;
                left.Snap();right.Snap();
                left.Play(frame,0,2.32f,.016f,0);right.Play(frame,1,2.32f,.016f,0);
            }
            void Pair(string name)=>Still(name,new Vector3(0,1.88f,-4.2f),Vector3.up,34);
            Set(1,9,8,24,1.16f);Pair("Jab");
            Set(2,9,15,37,1.39f);Pair("Kick");
            Set(5,6,9,56,1.06f);Pair("Hold");
            Set(7,8,14,37,1.06f);Still("Throw",new Vector3(0,2.69f,-5.9f),Vector3.up*1.56f,37);
            var pelvis=right.Figure["Pelvis"];
            float lift=pelvis.position.y;
            if(lift<1.8f)throw new System.InvalidOperationException("Lift too low");
            for(int step=15;step<34;step++){
                frame.a[41]=step;
                right.Play(frame,1,2.32f+step/60f,.016f,0);
            }
            var landed=pelvis.position;
            var low=right.Figure["Head"].position;
            frame.a[40]=10;frame.a[41]=0;frame.a[42]=32;
            right.Play(frame,1,2.89f,.016f,0);
            if((landed-pelvis.position).magnitude>.06f || (low-right.Figure["Head"].position).magnitude>.06f)
                throw new System.InvalidOperationException("Landing discontinuity");
            Debug.Log("PASS lift and knockdown continuity at "+lift);
            Set(0,10,24,36,1.37f);Pair("Down");
            for(int g=1;g<=3;g++){
                frame.g0=g;frame.g1=g%3+1;
                float distance=g==1?1.64f:g==2?1.86f:2.17f;
                int contact=Gear.Windup(g,true);
                Set(0,0,0,1,distance);Pair(Gear.Icons[g]+"Idle");
                Set(2,0,(int)(contact*.58f),contact+23,distance);Pair(Gear.Icons[g]+"Draw");
                Set(2,9,contact,contact+23,distance);Pair(Gear.Icons[g]+"Strike");
                Set(2,9,contact+6,contact+23,distance);Pair(Gear.Icons[g]+"Pass");
            }
            Object.DestroyImmediate(root.gameObject);Object.DestroyImmediate(tex);image.Release();
            Debug.Log("PASS figure pose sheet");
        }
    }
}
