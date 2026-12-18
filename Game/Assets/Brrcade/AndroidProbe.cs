#if BRRCADE_DIAGNOSTIC
using UnityEngine;
namespace Brrcade
{
    // This isolated build is for validating the player toolchain and native ABI.
    // It is never enabled for a distributable Brrcade player.
    public sealed class AndroidProbe : MonoBehaviour
    {
        readonly Practice test=new Practice();
        Wrestler left,right;
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot(){new GameObject("ABI probe").AddComponent<AndroidProbe>();}
        void Start(){
            var c=new GameObject("Camera").AddComponent<Camera>();c.transform.position=new Vector3(0,4.4f,-7.4f);
            c.transform.LookAt(Vector3.up*.52f);c.fieldOfView=53;c.backgroundColor=new Color32(21,48,80,255);
            c.clearFlags=CameraClearFlags.SolidColor;
            test.Start(0,3139);new Figure("Akhada",transform);
            left=new Wrestler(transform,false);right=new Wrestler(transform,true);
            Debug.Log("Brrcade isolated native match probe started.");
        }
        void Update(){
            var f=test.Current;var v=(f.Side(1).Position-f.Side(0).Position).normalized;
            test.Update(Time.unscaledDeltaTime,new Vector2(v.x,v.z),f.Tick%26<2?1:0);
            left.Play(f,0,Time.time,Time.deltaTime,0);
            right.Play(f,1,Time.time,Time.deltaTime,0);
            if(f.winner>0){Debug.Log("Native ABI probe completed");enabled=false;}
        }
    }
}
#endif
