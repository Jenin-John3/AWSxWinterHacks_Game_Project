#if UNITY_EDITOR_WIN
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Brrcade
{
    // A metre-wide, 50 cm high virtual workbench for the XR Simulation
    // ray scanner. The tabletop collider is geometry, not an injected hit
    // or a precomputed plane. Neither the fixture nor its camera ships.
    sealed class DeskFixture
    {
        GameObject desk;
        Shader enamel;
        public bool Prepare(){
            if(desk)return true;
            var objects=Object.FindObjectsByType<Transform>(FindObjectsSortMode.None);
            foreach(var t in objects){
                if(t.name!="Floor" || t.gameObject.layer!=30)continue;
                var env=t.root;
                desk=new GameObject("Heisenet • virtual desk");
                SceneManager.MoveGameObjectToScene(desk,env.gameObject.scene);
                desk.transform.SetParent(env,false);
                enamel=Resources.Load<Shader>("Shaders/Enamel");
                foreach(var item in objects)
                    if(item.root==env && item.name=="Simulated Bounding Box Table")item.gameObject.SetActive(false);
                Box("Lab floor",0,.018f,0,16,.018f,16,0x293d57);
                Box("Worktop",0,.475f,0,1.30f,.05f,1.04f,0x98552e,true);
                var rng=new System.Random(713);
                int[] tones={0xc69262,0xca9666,0xbf8859,0xd5a171,0xc38c5b,0xe0ad7a};
                for(int j=0;j<13;j++){
                    float z=(j-6)*.08f;
                    Box("Ash",0,.4999f,z,1.30f,.0012f,.0788f,tones[j%tones.Length]);
                    for(int i=0;i<7;i++){
                        float u=(float)rng.NextDouble(),v=(float)rng.NextDouble();
                        Box("Grain",u-.5f,.5006f,z+(v-.5f)*.07f,.025f+v*.19f,.0005f,.0008f+v*.0013f,tones[(j+i)%tones.Length]);
                    }
                }
                Box("Mat",0,.5012f,0,.76f,.001f,.56f,0x213342);
                Box("Mat border",0,.5019f,0,.75f,.0008f,.55f,0xb0cbc5);
                Box("Mat inset",0,.5025f,0,.746f,.0007f,.546f,0x31505b);
                // The spine and corners are ordinary desk details suitable
                // for identifying the two landmarks on independent phones.
                // A real, visible ruler edge gives each simulated view the
                // same two corners to tap. It has no tracking component.
                Box("Ruler",0,.504f,.235f,.30f,.002f,.046f,0xedb650);
                for(int i=0;i<=28;i++){
                    float h=i%5==0?.02f:.009f;
                    Box("Notch",(i-14)*.01f,.5052f,.2125f+h*.5f,.00125f,.0004f,h,0x734830);
                }
                Box("Notebook",.455f,.513f,.055f,.121f,.024f,.205f,0xe9d7b7);
                Box("Cover",.455f,.526f,.055f,.127f,.002f,.209f,0xc2432e);
                Box("Spine",.399f,.527f,.055f,.012f,.002f,.209f,0x631f19);
                Box("Label",.459f,.528f,.108f,.066f,.001f,.028f,0xffe5b6);
                Box("Pencil",-.426f,.506f,.015f,.009f,.009f,.165f,0xffb72e);
                Box("Eraser",-.426f,.506f,.104f,.009f,.009f,.013f,0xff856c);
                Box("Ferrule",-.426f,.506f,.096f,.0095f,.0095f,.007f,0xd2dfe7);
                for(int i=0;i<4;i++)
                    Box("Leg",(i%2*2-1)*.575f,.228f,(i/2*2-1)*.462f,.059f,.45f,.059f,0x663e2c);
                Debug.Log("XR simulation desk ready");
                return true;
            }
            return false;
        }
        void Box(string label,float x,float y,float z,float w,float h,float d,int rgb,bool physical=false){
            var part=GameObject.CreatePrimitive(PrimitiveType.Cube);
            part.name=label;
            part.layer=30;
            part.transform.SetParent(desk.transform,false);
            part.transform.localPosition=new Vector3(x,y,z);
            part.transform.localScale=new Vector3(w,h,d);
            part.GetComponent<Collider>().enabled=physical;
            var ink=new Material(enamel);
            ink.SetColor("_Tint",new Color32((byte)(rgb>>16),(byte)(rgb>>8),(byte)rgb,255));
            part.GetComponent<Renderer>().sharedMaterial=ink;
        }
    }
}
#endif
