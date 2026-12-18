using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEngine;
using UnityEngine.Rendering;

namespace Brrcade
{
    // BRR3 is an uncompressed, little-endian export of our Blender geometry.
    // It contains no scripts, external paths or network-loaded content.
    public sealed class Figure
    {
        sealed class Design
        {
            public Mesh mesh;
            public string[] names;
            public short[] parents;
            public Vector3[] pivots;
        }
        static readonly Dictionary<string,Design> cache=new Dictionary<string,Design>();
        static readonly int FlashId=Shader.PropertyToID("_Flash");
        static readonly int TintId=Shader.PropertyToID("_Tint");
        static Material enamel;
        readonly Dictionary<string,Transform> joints=new Dictionary<string,Transform>();
        readonly MaterialPropertyBlock block=new MaterialPropertyBlock();
        readonly Renderer surface;
        public readonly Transform Root;
        public Transform this[string key]=>joints[key];
        public bool Has(string key)=>joints.ContainsKey(key);
        public void Light(float flash,Color tint){
            block.SetFloat(FlashId,flash);block.SetColor(TintId,tint);surface.SetPropertyBlock(block);
        }
        public Figure(string model,Transform parent)
        {
            if(!enamel)enamel=new Material(Resources.Load<Shader>("Shaders/Enamel")){name="Hand painted vinyl"};
            if(!cache.TryGetValue(model,out var design))cache[model]=design=Read(model);
            Root=new GameObject(model).transform;
            Root.SetParent(parent,false);
            var bones=new Transform[design.names.Length];
            for(int i=0;i<bones.Length;i++){
                var joint=new GameObject(design.names[i]).transform;
                bones[i]=joint;
                int idx=design.parents[i];
                joint.SetParent(idx<0?Root:bones[idx],false);
                joint.localPosition=design.pivots[i]-(idx<0?Vector3.zero:design.pivots[idx]);
                joints[design.names[i]]=joint;
            }
            if(bones.Length==1){
                Root.gameObject.AddComponent<MeshFilter>().sharedMesh=design.mesh;
                surface=Root.gameObject.AddComponent<MeshRenderer>();
            }else{
                var skin=Root.gameObject.AddComponent<SkinnedMeshRenderer>();
                skin.sharedMesh=design.mesh;skin.bones=bones;skin.rootBone=Root;
                skin.localBounds=new Bounds(Vector3.up*.95f,Vector3.one*(bones.Length>10?5.6f:2.1f));
                skin.quality=SkinQuality.Bone1;
                skin.skinnedMotionVectors=false;skin.updateWhenOffscreen=false;
                surface=skin;
            }
            surface.sharedMaterial=enamel;surface.shadowCastingMode=ShadowCastingMode.Off;
            surface.receiveShadows=false;surface.reflectionProbeUsage=ReflectionProbeUsage.Off;
            surface.lightProbeUsage=LightProbeUsage.Off;surface.motionVectorGenerationMode=MotionVectorGenerationMode.ForceNoMotion;
        }
        static Design Read(string model)
        {
            var file=Resources.Load<TextAsset>("Art/"+model);
            if(!file)throw new InvalidDataException("Missing figure "+model);
            using var stream=new MemoryStream(file.bytes,false);
            using var data=new BinaryReader(stream,Encoding.ASCII);
            if(data.ReadUInt32()!=0x33525242)throw new InvalidDataException(model);
            int bones=data.ReadUInt16(),count=data.ReadInt32(),faces=data.ReadInt32();
            if(bones<1 || bones>128 || count<=0 || count>65535 || faces<=0 || faces>120000)throw new InvalidDataException(model);
            var d=new Design{names=new string[bones],parents=new short[bones],pivots=new Vector3[bones]};
            var bind=new Matrix4x4[bones];
            Vector3 ReadV()=>new Vector3(data.ReadSingle(),data.ReadSingle(),data.ReadSingle());
            for(int i=0;i<bones;i++){
                d.names[i]=Encoding.ASCII.GetString(data.ReadBytes(data.ReadByte()));
                d.parents[i]=data.ReadInt16();d.pivots[i]=ReadV();
                bind[i]=Matrix4x4.Translate(-d.pivots[i]);
            }
            var p=new Vector3[count];var n=new Vector3[count];var colors=new Color32[count];
            var skin=bones>1?new BoneWeight[count]:null;
            for(int i=0;i<count;i++){
                p[i]=ReadV();
                n[i]=new Vector3(data.ReadInt16(),data.ReadInt16(),data.ReadInt16())/32767f;
                colors[i]=new Color32(data.ReadByte(),data.ReadByte(),data.ReadByte(),data.ReadByte());
                int b=data.ReadByte();
                if(b>=bones)throw new InvalidDataException("Invalid joint index");
                if(skin!=null)skin[i]=new BoneWeight{boneIndex0=b,weight0=1};
            }
            var indices=new ushort[faces*3];
            for(int i=0;i<indices.Length;i++)indices[i]=data.ReadUInt16();
            var mesh=new Mesh{name=model+" • sculpt",vertices=p,normals=n,colors32=colors};
            mesh.SetIndices(indices,MeshTopology.Triangles,0);
            if(bones>1){mesh.bindposes=bind;mesh.boneWeights=skin;}
            mesh.RecalculateBounds();
            if(bones==1)mesh.UploadMeshData(true);
            d.mesh=mesh;Resources.UnloadAsset(file);
            return d;
        }
    }
}
