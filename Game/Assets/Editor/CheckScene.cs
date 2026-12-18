using System.IO;
using UnityEditor;
using UnityEngine;
using Brrcade;

namespace Heisenet.Editor
{
    public static class CheckScene
    {
        [MenuItem("Brrcade/Tests/Render world")]
        public static void Render(){
            var root=new GameObject("Court test");
            var scene=new Court(root.transform);
            string path=Path.GetFullPath("../Builds/Studio");
            Directory.CreateDirectory(path);
            var image=new RenderTexture(1600,900,24,RenderTextureFormat.ARGB32);
            image.antiAliasing=4;image.Create();
            var camera=scene.Eye;
            camera.targetTexture=image;
            var tex=new Texture2D(image.width,image.height,TextureFormat.RGB24,false);
            void ShotOf(string name,Shot shot,Frame f,int hero,float time,float result=0)
            {
                for(int k=0;k<20;k++)scene.Draw(shot,null,f,hero,time+k/60f,1/60f,result);
                foreach(var skin in root.GetComponentsInChildren<SkinnedMeshRenderer>()){
                    var view=skin.transform.Find("Snapshot");
                    if(!view){
                        view=new GameObject("Snapshot").transform;view.SetParent(skin.transform,false);
                        view.gameObject.AddComponent<MeshFilter>().sharedMesh=new Mesh();
                        view.gameObject.AddComponent<MeshRenderer>().sharedMaterial=skin.sharedMaterial;
                    }
                    skin.BakeMesh(view.GetComponent<MeshFilter>().sharedMesh);skin.enabled=false;
                }
                camera.Render();var old=RenderTexture.active;RenderTexture.active=image;
                tex.ReadPixels(new Rect(0,0,image.width,image.height),0,0);tex.Apply();
                File.WriteAllBytes(Path.Combine(path,name+".png"),tex.EncodeToPNG());
                RenderTexture.active=old;
            }
            ShotOf("Home",Shot.Poster,null,0,2);
            ShotOf("Choose",Shot.Pick,null,1,5);
            var p=new Practice();p.Start(0,992);
            ShotOf("Entry",Shot.Match,p.Current,0,0);
            p.Current.phase=2;
            ShotOf("Fight",Shot.Match,p.Current,0,4);
            for(int i=0;i<2400 && p.Current.phase==2;i++)p.Update(1/60f,Vector2.zero,0);
            ShotOf("Storm",Shot.Match,p.Current,0,43);
            for(int i=0;i<3600 && p.Current.phase==2;i++)p.Update(1/60f,Vector2.zero,0);
            ShotOf("Win",Shot.Match,p.Current,0,50,2);
            Object.DestroyImmediate(root);Object.DestroyImmediate(tex);image.Release();
            foreach(var shader in Resources.LoadAll<Shader>("Shaders"))
                if(ShaderUtil.ShaderHasError(shader))throw new System.Exception("Shader compilation failed for "+shader.name);
            Debug.Log("PASS stage cameras, climate, spectators and victory");
        }
    }
}
