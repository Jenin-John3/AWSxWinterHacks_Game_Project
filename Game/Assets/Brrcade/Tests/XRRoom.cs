#if UNITY_EDITOR_WIN
using System.IO;
using UnityEngine;
using UnityEngine.XR.Simulation;
using static UnityEngine.Mathf;

namespace Brrcade
{
    public sealed partial class BrrcadeGame
    {
        Placement lastStep;
        float stepAt,settled;
        bool checkedPose,retaking,unready,seenPause;
        int sampled=-1;
        // These are visible corners on the virtual worktop. Each camera has
        // to find its own surface through XR Simulation and the game's UI.
        // The tests never set an AR plane, ring pose, layout or match state.
        void TableMatch(float life){
            bool creator=testKind.EndsWith("host");
            bool audience=testKind.EndsWith("fan");
            if(testKind=="xrroomredoguest"){
                if(!retaking && page==Page.Lobby && frame.CanStart && life>.36f && Now-lastAction>.30f){
                    retaking=true;checkedPose=false;PressAt(W-150,77);return;
                }
                if(retaking && page==Page.Placement){
                    if(frame.phase!=0){Debug.LogError("Match started during realignment");return;}
                    if(frame.ready==1)unready=true;
                }
                if(retaking && page==Page.Lobby && checkedPose && !unready){
                    Debug.LogError("Guest was ready while realigning");return;
                }
                if(retaking && unready && checkedPose && page==Page.Lobby && frame.CanStart && !seenPause){
                    seenPause=true;Debug.Log("PASS guest realigned and automatically returned ready");
                }
            }
            if(page==Page.Placement && life>38){
                Debug.LogError("Shared desk timeout / "+table.Step+" / "+table.Guidance);return;
            }
            if(table.Displaying){
                if(!virtualEye)virtualEye=FindAnyObjectByType<SimulationCameraPoseProvider>();
                if(virtualEye){
                    deskFixture.Prepare();
                    bool scanning=!Placed;
                    float scan=scanning?1-SmoothStep(0,1,InverseLerp(2.2f,3.8f,life)):0;
                    float time=Live?frame.Tick/60f:0;
                    float angle=creator?-.09f:PI-.15f;
                    if(audience)angle=PI+.19f;
                    float yaw=angle+Sin(life*2.6f)*.42f*scan;
                    float height=.478f+scan*.045f*Cos(life*2.1f),back=.439f;
                    if(Live){
                        float travel=SmoothStep(0,1,Clamp01(time/4));
                        yaw+=audience?time*.31f:Sin(.43f*time)*.66f;
                        back-=travel*(.092f+.043f*Sin(time*.55f));
                        height+=travel*(Sin(time*.81f)*.091f-.044f);
                    }
                    Vector3 focus=new Vector3(0,.50f,Placed?-.035f:.047f);
                    Vector3 eye=focus+Quaternion.Euler(0,yaw*Rad2Deg,0)*new Vector3(0,height,-back);
                    virtualEye.transform.SetPositionAndRotation(eye,Quaternion.LookRotation(focus-eye));
                }
            }
            if(Placed && table.Tracking){
                if(!checkedPose){
                    fixedPose=table.RingPose;
                    var p=fixedPose.position;
                    var dir=fixedPose.forward;
                    string saved=System.FormattableString.Invariant($"{p.x:R}\t{p.y:R}\t{p.z:R}\t{dir.x:R}\t{dir.z:R}\t{table.Width:R}");
                    File.WriteAllText(Path.Combine(directory,"anchor.tsv"),saved);
                    Debug.Log("XR local pose "+saved);
                    checkedPose=true;
                }else if(Vector3.Distance(table.RingPose.position,fixedPose.position)>.005f ||
                          Quaternion.Angle(table.RingPose.rotation,fixedPose.rotation)>.6f){
                    Debug.LogError("A fixed virtual anchor moved");return;
                }
            }
            if(Live && frame.phase==2 && frame.Tick!=sampled){
                sampled=frame.Tick;
                var a=frame.Side(0);var b=frame.Side(1);
                string row=System.FormattableString.Invariant($"{frame.round}\t{sampled}\t{a.Health:R}\t{b.Health:R}\t{a.Position.x:R}\t{a.Position.z:R}\t{b.Position.x:R}\t{b.Position.z:R}\t{(int)a.Action}\t{(int)b.Action}\t{frame.cheers}\t{frame.g0}\t{frame.g1}");
                var s=frame.snow;
                row+=System.FormattableString.Invariant($"\t{a.Energy:R}\t{b.Energy:R}\t{s.at}\t{s.target}\t{s.hit}\t{s.x:R}\t{s.z:R}\t{s.r0}\t{s.r1}\t{s.charge}\t{s.hot}\t{s.radius:R}");
                File.AppendAllText(Path.Combine(directory,"states.tsv"),row+"\n");
            }
            if(Now<firstTap || Now-lastAction<.133f)return;
            if(page==Page.View){if(life>.93f)PressAt(C-360,547);return;}
            if(page==Page.Placement){
                var step=table.Step;
                if(step!=lastStep){lastStep=step;stepAt=Now;Debug.Log("XR "+step+" "+table.Guidance);}
                if(step==Placement.Problem){Debug.LogError("Unavailable camera / "+table.Problem);return;}
                if(!table.Ready || !virtualEye || life<2.3f || Now-stepAt<.57f || Now-lastAction<.4f)return;
                if(step==Placement.Scan){
                    Snap("Surface");
                    if(life>3.93f && Project(new Vector3(0,.5f,-.048f),out var tap))PressAt(tap.x,tap.y);
                }else if(step==Placement.Adjust){
                    if(Abs(table.RingPose.position.y-.50f)>.036f){table.ResetPoints();return;}
                    Snap("Size");
                    if(table.Width>.43f)PressAt(407,793);
                    else if(Now-stepAt>2f)PressAt(W-285,789);
                }else if(step==Placement.PointA || step==Placement.PointB){
                    bool a=step==Placement.PointA;
                    Snap(a?"A":"B");
                    if(life<4.02f || Now-stepAt<1.55f)return;
                    var corner=new Vector3(a?-.15f:.15f,.5f,.212f);
                    if(!Project(corner,out var tap)){Debug.LogError("Ruler outside view");return;}
                    PressAt(tap.x,tap.y);
                }else if(step==Placement.Review){
                    Snap("Review");
                    if(Now-stepAt>1.65f)PressAt(W-231,795);
                }
                return;
            }
            if(page==Page.Lobby && audience && checkedPose && !seenPause){
                seenPause=true;File.WriteAllText(Path.Combine(directory,"watching.txt"),"ready");
            }
            if(page==Page.Lobby && creator && frame!=null){
                // Let the host show its two reference points to the other player.
                if(sheet==Sheet.None && testStep==1 && !sawGuide && life>2.4f){
                    sawGuide=true;PressAt(W-421,76);return;
                }
                if(table.ShowGuide){
                    Snap("Guide");
                    if(life>4.93f)PressAt(W-421,79);
                    return;
                }
                if(!frame.CanStart && settled!=0){
                    Debug.Log("PASS host observed ready state withdrawn before the bell");
                    settled=0;
                }
                if(frame.CanStart && frame.fans>0 && settled==0)settled=Now;
                string fanDir=Path.Combine(shared,"xrroomfan");
                if(settled>0 && Directory.Exists(fanDir) && !File.Exists(Path.Combine(fanDir,"watching.txt")))return;
                if(settled>0 && Now-settled<2.1f)return;
            }
            if(page==Page.Live && (!checkedPose || !Placed)){Debug.LogError("Match lost the local anchor");return;}
            RoomTour(life);
        }
    }
}
#endif
