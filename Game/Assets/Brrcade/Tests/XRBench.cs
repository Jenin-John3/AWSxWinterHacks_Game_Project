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
        Vector3 referenceA,referenceB;
        bool secondView,sawGuide;
        int checks,trimStep;
        float missedAt;
        Vector3 chosenSpot;
        float[] oldLayout;
        void VerifyTrim(){
            if(trimStep==0){
                if(page!=Page.Lobby || !table.Tracking)return;
                oldLayout=(float[])table.Layout.Clone();fixedPose=table.RingPose;
            }
            if(trimStep>0){
                for(int j=0;j<5;j++)if(oldLayout[j]!=table.Layout[j]){
                    Debug.LogError("Local alignment changed game measurements");return;
                }
            }
            switch(trimStep){
                case 0:case 6:case 9:PressAt(W-187,658);break;
                case 1:case 7:
                    if(sheet!=Sheet.Align){Debug.LogError("Missing adjustment controls");return;}
                    Snap("Adjust");PressAt(C+253,793);break;
                case 2:
                    if(table.LiftCm!=1){Debug.LogError("Local height change missing");return;}
                    lastAction=Now;
                    input.Add(3,new Vector2(C+83,462),new Vector2(C,438),new Vector2(83,24),false,false);
                    break;
                case 3:
                    if(TableFrame.Flat(fixedPose.position-table.RingPose.position).magnitude<.012f){
                        Debug.LogError("Local drag failed");return;
                    }
                    lastAction=Now;
                    input.Add(1,new Vector2(C-89,422),new Vector2(C-120,455),new Vector2(31,-33),false,false);
                    input.Add(2,new Vector2(C+89,488),new Vector2(C+120,455),new Vector2(-31,33),false,false);
                    break;
                case 4:
                    if(Quaternion.Angle(fixedPose.rotation,table.RingPose.rotation)<4f){
                        Debug.LogError("Local rotation failed");return;
                    }
                    Snap("Offset");PressAt(73,82);break;
                case 5:
                    if(sheet!=Sheet.None || Vector3.Distance(fixedPose.position,table.RingPose.position)>.001f ||
                       Quaternion.Angle(fixedPose.rotation,table.RingPose.rotation)>.1f){
                        Debug.LogError("Local adjustment was not rolled back");return;
                    }
                    lastAction=Now;break;
                case 8:PressAt(W-203,790);break;
                case 10:
                    if(table.LiftCm!=1){Debug.LogError("Local adjustment was not retained");return;}
                    PressAt(178,799);break;
                case 11:PressAt(W-203,790);break;
                case 12:
                    if(sheet!=Sheet.None || table.LiftCm!=0){Debug.LogError("Reset alignment failed");return;}
                    Debug.Log("PASS local trim height, drag, twist, cancel, apply and reset with unchanged room layout");
                    FinishTest();return;
            }
            trimStep++;
        }
        void MatchSpots(float life,Placement step){
            if(life<2.84f || !table.Ready)return;
            if(testKind=="xredge" && step==Placement.PointA){PressAt(507,791);return;}
            if(step==Placement.PointA || step==Placement.PointB || table.Measuring){
                bool first=step==Placement.PointA || step==Placement.EdgeA;
                Snap(first?"MatchA":"MatchB");
                if(!Project(first?referenceA:referenceB,out var xy))return;
                PressAt(xy.x,xy.y);
            }
            if(step==Placement.Review){
                var dx=Vector3.Distance(fixedPose.position,table.RingPose.position);
                var angle=Quaternion.Angle(fixedPose.rotation,table.RingPose.rotation);
                if(checks==1 && angle<173){Debug.LogError("Swap A/B did not reverse the ring");return;}
                if(checks!=1 && (dx>.029f || angle>3.2f)){Debug.LogError($"Opposite-view alignment drift {dx} m {angle} degrees");return;}
                if(checks==0 || checks==1){
                    if(checks==0)Snap("Matched");else Snap("Reversed");
                    PressAt(570,792);
                }else{
                    PressAt(W-266,791);
                    Debug.Log($"PASS XR repeated scan from opposite side. Requested the same simulated points. Error {dx:F4} m {angle:F2} degrees.");
                }
                checks++;
            }
        }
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
                if(testKind=="xredge")table.WithoutDetectedSurfaces();
                if(!virtualEye)virtualEye=FindAnyObjectByType<SimulationCameraPoseProvider>();
                if(virtualEye){
                    if(testKind!="xrfloor")deskFixture.Prepare();
                    float u=lockTime>0?Max(0,Now-lockTime):0;
                    float yaw=lockTime==0?Sin(life*2.4f)*.37f:.025f+Min(u,5.47f)*.56f;
                    float dy=lockTime==0?.045f*Cos(3.2f*life):.078f*Sin(u*1.15f);
                    if(testKind=="xredge" && lockTime==0 && life>2){yaw=-.18f;dy=.03f;}
                    if(secondView){
                        float scan=1-SmoothStep(0,1,InverseLerp(2.1f,2.6f,life));
                        yaw=PI-.22f+Sin(life*3.8f)*.46f*scan;
                        dy=.07f*Cos(4*life)*scan;
                    }
                    Vector3 p=Quaternion.Euler(0,yaw*Rad2Deg,0)*new Vector3(0,.917f+dy,-.411f);
                    if(testKind=="xrspot" && lockTime==0){
                        // Pan the centre beyond the back edge of the simulated
                        // desk. Both the plane and raycasts are real XR data.
                        p=new Vector3(.46f,.96f,-.395f);
                        var at=new Vector3(missedAt>0?.775f:.437f,.50f,0);
                        if(step!=Placement.Scan){
                            p=new Vector3(.22f,.985f,-.38f);
                            at=new Vector3(.22f,.50f,.084f);
                        }
                        if(missedAt==0){
                            p.x+=.073f*Sin(3*life);p.y+=.06f*Cos(4*life);
                        }
                        virtualEye.transform.SetPositionAndRotation(p,Quaternion.LookRotation(at-p));
                    }else virtualEye.transform.SetPositionAndRotation(p,Quaternion.LookRotation(new Vector3(0,.517f,0)-p));
                }
            }
            if(life<.43f || Now-lastAction<.31f || Now<firstTap)return;
            if(page==Page.Home){PressAt(184,460);return;}
            if(page==Page.Pick){PressAt(306,769);return;}
            if(page==Page.Style){PressAt(301,789);return;}
            if(page==Page.View){PressAt(C-350,540);return;}
            if(page==Page.Placement){
                if(step==Placement.Problem){Debug.LogError("XR unavailable "+table.Problem);return;}
                if(!table.Ready)return;
                if(secondView){MatchSpots(life,step);return;}
                if(testKind=="xrspot"){
                    if(step==Placement.Scan){
                        if(missedAt==0){
                            if(life>2.85f && table.AimReady){Snap("Centred");missedAt=Now;}
                            return;
                        }
                        if(Now-missedAt<.45f)return;
                        if(!table.NearbySpot(out chosenSpot))return;
                        Snap("Nearby");PressAt(W-209,791);return;
                    }
                    if(step==Placement.Adjust && testStep==0){
                        if(Vector3.Distance(chosenSpot,table.RingPose.position)>.01f ||
                           Abs(table.RingPose.position.y-.5f)>.035f){
                            Debug.LogError("The offered spot jumped off the desk");return;
                        }
                        Debug.Log("PASS panned past the desk and selected the visible tracked spot");
                    }
                    // After choosing the desk, force the original plane to
                    // disappear. Drag, A and B must all keep the chosen level.
                    table.WithoutDetectedSurfaces();
                    if(step==Placement.PointA || step==Placement.PointB){
                        bool a=step==Placement.PointA;
                        Snap(a?"PointA":"PointB");
                        if(!Project(new Vector3(a?-.15f:.15f,.50f,.212f),out var corner)){
                            Debug.LogError("Ruler beyond view");return;
                        }
                        PressAt(corner.x,corner.y);return;
                    }
                    if(step==Placement.Review){
                        if(Abs(table.MeasuredCm-30)>1){Debug.LogError("Incorrect projected ruler span");return;}
                        if(Abs(table.A.y-chosenSpot.y)>.001f || Abs(table.B.y-chosenSpot.y)>.001f ||
                           Abs(table.RingPose.position.y-chosenSpot.y)>.001f){
                            Debug.LogError("A pin or drag fell off the selected level");return;
                        }
                        if(testStep==3)Debug.Log("PASS level preserved through drag, A and B after plane loss");
                    }
                }
                if(testKind=="xredge"){
                    if(life<2.6f)return;
                    if(step==Placement.Scan){Snap("BlankDesk");PressAt(176,789);return;}
                    if(step==Placement.EdgeSize){Snap("LevelEdge");PressAt(C+188,697);return;}
                    if(table.Measuring){
                        bool a=step==Placement.EdgeA;
                        Snap(a?"EdgeA":"EdgeB");
                        if(!Project(new Vector3(a?-.15f:.15f,.5f,.212f),out var point)){
                            Debug.LogError("Measured edge is outside view");return;
                        }
                        PressAt(point.x,point.y);return;
                    }
                    if(step==Placement.Adjust){
                        if(!table.FromEdge || Abs(table.RingPose.position.y-.5f)>.012f){
                            Debug.LogError("Measured edge height was wrong");return;
                        }
                        if(testStep==0){
                            Debug.Log("PASS measured 30 cm edge with no surface detectors, height "+table.RingPose.position.y);
                            lastAction=Now;testStep++;Snap("EdgePreview");
                            input.Add(3,new Vector2(C,460),new Vector2(C,285),new Vector2(0,175),false,false);
                            return;
                        }
                        Snap("Dragged");PressAt(W-251,792);return;
                    }
                }
                if(step==Placement.Adjust && testKind!="xrfloor" && Abs(table.RingPose.position.y-.5f)>.035f){table.ResetPoints();return;}
                if(step==Placement.Scan){
                    if(life>1.5f)Snap("Scanning");
                    if(life>1.9f && table.AimReady)PressAt(W-209,791);
                }else if(step==Placement.Adjust){
                    Snap("Preview");
                    if(testStep==0){
                        testStep++;lastAction=Now;
                        Vector2 delta=testKind=="xrspot"?new Vector2(-261,15):new Vector2(54,15);
                        var start=new Vector2(C,438);
                        input.Add(3,start+delta,start,delta,false,false);
                    }else if(testStep==1){
                        testStep++;lastAction=Now;
                        input.Add(1,new Vector2(C-102,446),new Vector2(C-120,455),new Vector2(18,-9),false,false);
                        input.Add(2,new Vector2(C+102,464),new Vector2(C+120,455),new Vector2(-18,9),false,false);
                    }else if(testStep==2){
                        if(Abs(table.Width-.512f)>.006f){Debug.LogError("Pinch width "+table.Width+" instead of about 51 cm");return;}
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
                if(testKind=="xrtrim"){VerifyTrim();return;}
                if(secondView){
                    if(page==Page.Lobby && life>.74f){
                        if(checks<3 || Vector3.Distance(fixedPose.position,table.RingPose.position)>.03f)
                            Debug.LogError("Reacquired anchor did not recover");
                        else FinishTest();
                    }
                    return;
                }
                if(lockTime==0){
                    fixedPose=table.RingPose;
                    referenceA=table.A;referenceB=table.B;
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
                    // A full orbit eventually returns to the original pixel. Measure
                    // once on the far side, even when opening a room takes longer.
                    if(marker==0 && parallax<input.PixelsWide*.042f){Debug.LogError("No measurable parallax "+parallax);return;}
                    if(marker==0){
                        marker=1;
                        Debug.Log("PASS XR Simulation provider, tapped, moved, resized, paired, anchored, observed parallax of "+parallax+" px");
                    }
                    if(Now-lockTime>4.4f){
                        if(testKind!="xralign" && testKind!="xredge"){FinishTest();return;}
                        if(page!=Page.Lobby)return;
                        if(!sawGuide){PressAt(W-440,80);sawGuide=true;return;}
                        if(!table.ShowGuide){Debug.LogError("Landmarks were hidden");return;}
                        Snap("Landmarks");
                        if(Now-lockTime>5.3f){secondView=true;PressAt(W-153,81);}
                    }
                }
            }
        }
    }
}
#endif
