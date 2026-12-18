#if UNITY_EDITOR_WIN
using UnityEngine;
using UnityEngine.XR.ARFoundation;
using UnityEngine.XR.Simulation;
using static UnityEngine.Mathf;

namespace Brrcade
{
    public sealed partial class BrrcadeGame
    {
        readonly DeskFixture deskFixture=new DeskFixture();
        SimulationCameraPoseProvider virtualEye;
        Pose fixedPose;
        float nextTelemetry,lockTime;
        Vector3 firstProjection;
        int marker;
        void VirtualTable(float life)
        {
            var step=table.Step;
            if(Now>=nextTelemetry && (page==Page.Placement || Placed)){
                nextTelemetry=Now+1.5f;
                var planes=FindAnyObjectByType<ARPlaneManager>();
                var available=planes?planes.trackables.count:0;
                var pos=table.Eye?table.Eye.transform.position:Vector3.zero;
                Debug.Log("XR "+step+" "+ARSession.state+" planes="+available+" hit="+table.HasPlane+
                    " eye="+pos.ToString("F3")+" ring="+table.RingPose.position.ToString("F3")+" "+table.Guidance);
            }
            if(page==Page.Placement && life>28){
                Snap("TimedOut");
                Debug.LogError("XR did not lock in test scene at "+step+" "+table.Guidance);return;
            }
            if(table.Displaying){
                if(!virtualEye)virtualEye=FindAnyObjectByType<SimulationCameraPoseProvider>();
                if(virtualEye){
                    if(testKind!="xrfloor")deskFixture.Prepare();
                    float u=lockTime>0?Max(0,Now-lockTime):0;
                    float yaw=lockTime==0?Sin(life*2.4f)*.37f:.025f+u*.56f;
                    float dy=lockTime==0?.045f*Cos(3.2f*life):.078f*Sin(u*1.15f);
                    Vector3 p=Quaternion.Euler(0,yaw*Rad2Deg,0)*new Vector3(0,.917f+dy,-.411f);
                    virtualEye.transform.SetPositionAndRotation(p,Quaternion.LookRotation(new Vector3(0,.517f,0)-p));
                }
            }
            if(life<.43f || Now-lastAction<.31f || Now<firstTap)return;
            if(page==Page.Home){PressAt(184,460);return;}
            if(page==Page.Pick){PressAt(306,769);return;}
            if(page==Page.View){PressAt(C-350,540);return;}
            if(page==Page.Placement){
                if(step==Placement.Problem){Debug.LogError("XR unavailable "+table.Problem);return;}
                if(!table.Ready)return;
                if(step==Placement.Adjust && testKind!="xrfloor" && Abs(table.RingPose.position.y-.5f)>.035f){table.ResetPoints();return;}
                if(step==Placement.Scan){
                    if(life>1.5f)Snap("Scanning");
                    if(life>1.9f && table.HasPlane)PressAt(C,438);
                }else if(step==Placement.Adjust){
                    Snap("Preview");
                    if(testStep==0){
                        testStep++;lastAction=Now;
                        input.Add(3,new Vector2(C+54,453),new Vector2(C,438),new Vector2(54,15),false,false);
                    }else if(testStep==1){
                        testStep++;lastAction=Now;
                        input.Add(1,new Vector2(C-102,446),new Vector2(C-120,455),new Vector2(18,-9),false,false);
                        input.Add(2,new Vector2(C+102,464),new Vector2(C+120,455),new Vector2(-18,9),false,false);
                    }else if(testStep==2){
                        if(table.Width>=.5f){Debug.LogError("Pinch was not applied");return;}
                        Snap("Resized");testStep++;PressAt(W-266,791);
                    }
                }else if(step==Placement.PointA){
                    Snap("PointA");PressAt(C-188,448);
                }else if(step==Placement.PointB){
                    Snap("PointB");PressAt(C+188,448);
                }else if(step==Placement.Review){
                    Snap("Review");
                    if(table.Layout==null || !table.Pairs || table.Layout[1]<=.12f){Debug.LogError("No paired layout");return;}
                    if(testStep==3){lastAction=Now;testStep++;return;}
                    PressAt(W-266,791);
                }
            }
            if(Placed && table.Tracking){
                if(lockTime==0){
                    fixedPose=table.RingPose;
                    firstProjection=table.Eye.WorldToScreenPoint(fixedPose.position+fixedPose.rotation*Vector3.right*.118f);
                    lockTime=Now;return;
                }
                Snap("Locked");
                if(Vector3.Distance(table.RingPose.position,fixedPose.position)>.005f ||
                    Quaternion.Angle(table.RingPose.rotation,fixedPose.rotation)>.6f){
                    Debug.LogError("A fixed test anchor moved in world space");return;
                }
                if(Now-lockTime>1.4f)Snap("Angle");
                if(Now-lockTime>3.34f){
                    Snap("Opposite");
                    var pixels=table.Eye.WorldToScreenPoint(fixedPose.position+fixedPose.rotation*Vector3.right*.118f);
                    var parallax=Vector2.Distance(pixels,firstProjection);
                    if(parallax<input.PixelsWide*.042f){Debug.LogError("No measurable parallax "+parallax);return;}
                    if(marker==0){
                        marker=1;
                        Debug.Log("PASS XR Simulation provider, tapped, moved, resized, paired, anchored, observed parallax of "+parallax+" px");
                    }
                    if(Now-lockTime>4.4f)FinishTest();
                }
            }
        }
    }
}
#endif
