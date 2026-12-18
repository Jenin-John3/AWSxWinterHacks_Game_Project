using System;
using System.Collections;
using System.Collections.Generic;
using Unity.XR.CoreUtils;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.XR;
using UnityEngine.XR.ARFoundation;
using UnityEngine.XR.ARSubsystems;
using UnityEngine.XR.Management;
#if UNITY_ANDROID
using UnityEngine.Android;
#endif

namespace Brrcade
{
    public enum Placement { Closed, Starting, Scan, Adjust, PointA, PointB, EdgeSize, EdgeA, EdgeB, Review, Anchoring, Locked, Problem }

    // All tracking data belongs to the local AR session. Only five numbers
    // describing the ring relative to two chosen points cross the network.
    [DefaultExecutionOrder(-30)]
    public sealed partial class Tabletop : MonoBehaviour
    {
        GameObject sessionRoot,originRoot;
        XRManagerSettings manager;
        ARSession arSession;
        ARPlaneManager planes;
        ARRaycastManager rays;
        ARAnchorManager anchors;
        ARAnchor anchor;
        ARPlane savedPlane;
        Vector3 savedLocal;
        float savedAt;
        readonly List<ARRaycastHit> hits=new List<ARRaycastHit>(12);
        Pose pose,filtered;
        Vector3 anchorOffset;
        Quaternion anchorRotation;
        int epoch;
        float hintUntil,lostAt,started,lockAt;
        bool publish,joining,canPlace,providerBusy,byHand,steady;
        Vector3 aim;
        float[] received;
        string warning;
        public Camera Eye{get;private set;}
        public Placement Step{get;private set;}
        public float Width{get;private set;}
        public Vector3 A{get;private set;}
        public Vector3 B{get;private set;}
        public float[] Layout{get;private set;}
        public string Problem{get;private set;}
        public bool IsGuest=>joining;
        public bool Pairs=>publish || (joining && !byHand && received[1]>0);
        public bool Manual=>byHand;
        public bool HasGuide=>Pairs && (Step==Placement.Review || Confirmed);
        public bool ShowGuide{get;set;}
        public Vector3 GuidePoint(bool second){
            Vector3 p=second?B:A;
            if(!Confirmed)return p;
            var ring=RingPose;
            return ring.position+ring.rotation*Quaternion.Inverse(pose.rotation)*(p-pose.position);
        }
        public int MeasuredCm=>Mathf.RoundToInt(TableFrame.Flat(B-A).magnitude*100);
        public int AimCm=>Mathf.RoundToInt(TableFrame.Flat(aim-A).magnitude*100);
        public bool AimMatches=>canPlace && (joining?
            TableFrame.Direction(A,aim,received[1],out _):TableFrame.Pair(A,aim,0,out _));
        public bool Displaying=>Eye && Eye.isActiveAndEnabled && Step!=Placement.Closed && Step!=Placement.Problem;
        public bool Confirmed=>Step==Placement.Locked;
        public bool Ready=>Displaying && ARSession.state==ARSessionState.SessionTracking;
        public bool Tracking=>Ready && (!Confirmed || (anchor && anchor.trackingState==TrackingState.Tracking));
        public bool Visible=>Tracking && !ShowGuide && (Step==Placement.Adjust || Step==Placement.Review ||
            Step==Placement.Locked || Step==Placement.Anchoring);
        public bool HasPlane=>canPlace;
        public int Outline(Vector3[] vertices)
        {
            if(!Ready || !planes || !planes.enabled || !Eye)return 0;
            ARPlane chosen=null;float best=float.MaxValue;
            foreach(var item in planes.trackables){
                if(!Horizontal(item) || !item.boundary.IsCreated || item.boundary.Length<3)continue;
                if(Step==Placement.Scan && savedPlane && Time.unscaledTime-savedAt<=3 && item!=savedPlane)continue;
                var pc=Eye.WorldToViewportPoint(item.center);
                if(pc.z<.12f || pc.z>6)continue;
                float cost=(pc.x-.5f)*(pc.x-.5f)+(pc.y-.5f)*(pc.y-.5f)+pc.z*.025f;
                if(cost>=best)continue;
                chosen=item;best=cost;
            }
            if(!chosen)return 0;
            var loop=chosen.boundary;
            int count=Mathf.Min(vertices.Length,loop.Length);
            for(int k=0;k<count;k++){
                var xy=loop[k*loop.Length/count];
                vertices[k]=chosen.transform.TransformPoint(new Vector3(xy.x,0,xy.y));
            }
            return count;
        }
        public bool Unstable=>Confirmed && lostAt>0 && Time.unscaledTime-lostAt>1.2f;
        public bool LongLoss=>Confirmed && lostAt>0 && Time.unscaledTime-lostAt>4;
        public bool AimReady=>canPlace && Ready && (Step!=Placement.PointB || AimMatches);
        public float TargetLength=>joining?received[1]:0;
        public void MarkCentre(){
            if(AimReady)Tap(Eye.pixelRect.center);
        }
        public int SpanCm=>joining?Mathf.RoundToInt(received[1]*100):0;
        Pose RawPose {
            get{
                if(Confirmed && anchor){
                    var t=anchor.transform;
                    var r=t.rotation*anchorRotation;
                    return new Pose(t.TransformPoint(anchorOffset),Quaternion.Euler(0,r.eulerAngles.y,0));
                }
                return pose;
            }
        }
        public void Begin(bool host,float[] layout=null)
        {
            End();
            publish=host;joining=layout!=null;byHand=false;ShowGuide=false;steady=false;measured=false;ClearPatch();
            ResetTrim();SaveTrim();
            pose=Pose.identity;A=Vector3.zero;B=Vector3.zero;
            received=layout;
            Width=joining?layout[0]:.60f;
            Layout=null;
            Problem=null;Step=Placement.Starting;
            started=Time.unscaledTime;
            StartCoroutine(Boot(epoch));
        }
        IEnumerator Boot(int ticket)
        {
            bool simulation=false;
#if UNITY_EDITOR_WIN
            simulation=(Environment.GetEnvironmentVariable("BRRCADE_TOUR")??"").StartsWith("xr",StringComparison.Ordinal);
#endif
            if(Application.platform!=RuntimePlatform.Android && !simulation){
                Fail("Tabletop AR needs an Android phone with Google Play Services for AR.");
                yield break;
            }
#if UNITY_ANDROID && !UNITY_EDITOR
            if(!Permission.HasUserAuthorizedPermission(Permission.Camera)){
                bool returned=false;
                var cb=new PermissionCallbacks();
                cb.PermissionGranted+=_=>returned=true;
                cb.PermissionDenied+=_=>returned=true;
                Permission.RequestUserPermission(Permission.Camera,cb);
                while(!returned && !Permission.HasUserAuthorizedPermission(Permission.Camera) && ticket==epoch){
                    if(Time.unscaledTime-started>45f)break;
                    yield return null;
                }
                if(ticket!=epoch)yield break;
                if(!Permission.HasUserAuthorizedPermission(Permission.Camera)){
                    Fail("Camera access is off. Allow it in Android settings or play in 3D.");
                    yield break;
                }
            }
#endif
            if(ticket!=epoch)yield break;
            // Unity keeps availability in a process-wide state. Let an outstanding
            // check finish even if someone backs out, or the next attempt may
            // wait forever in CheckingAvailability. Only the latest request can
            // start the camera, show the installer or change the placement UI.
            while(providerBusy && ticket==epoch)yield return null;
            if(ticket!=epoch)yield break;
            manager=XRGeneralSettings.Instance?.Manager;
            if(!manager){Fail("AR services are unavailable on this device.");yield break;}
            providerBusy=true;
            try{
                if(!manager.isInitializationComplete)yield return manager.InitializeLoader();
                if(ticket!=epoch)yield break;
                if(!manager.activeLoader){Fail("An AR provider could not start. You can still use the 3D ring.");yield break;}
                yield return ARSession.CheckAvailability();
                if(ticket!=epoch)yield break;
                if(ARSession.state==ARSessionState.NeedsInstall)yield return ARSession.Install();
            }finally{
                providerBusy=false;
                if(ticket!=epoch)ReleaseProvider();
            }
            if(ticket!=epoch)yield break;
            if(ARSession.state!=ARSessionState.Ready && ARSession.state!=ARSessionState.SessionInitializing &&
               ARSession.state!=ARSessionState.SessionTracking){
                Fail("Install or update Google Play Services for AR on a supported phone, or play in 3D.");
                yield break;
            }
            manager.StartSubsystems();
            MakeOrigin();
            started=Time.unscaledTime;
            Step=joining && Pairs?Placement.PointA:Placement.Scan;
        }
        static GameObject Child(string label,Transform parent)
        {
            var g=new GameObject(label);g.transform.SetParent(parent,false);return g;
        }
        void MakeOrigin()
        {
            sessionRoot=new GameObject("Tabletop tracking");
            sessionRoot.SetActive(false);
            arSession=sessionRoot.AddComponent<ARSession>();
            arSession.attemptUpdate=false;arSession.matchFrameRateRequested=false;
            arSession.requestedTrackingMode=TrackingMode.PositionAndRotation;
            sessionRoot.AddComponent<ARInputManager>();

            originRoot=new GameObject("Local table space");
            originRoot.SetActive(false);
            var rig=originRoot.AddComponent<XROrigin>();
            var offset=Child("Tracking origin",originRoot.transform);
            var view=Child("Rear camera",offset.transform);
            Eye=view.AddComponent<Camera>();
            Eye.nearClipPlane=.015f;Eye.farClipPlane=32f;
            Eye.allowHDR=false;Eye.depth=2;
            Eye.clearFlags=CameraClearFlags.SolidColor;
            Eye.backgroundColor=new Color(.035f,.07f,.12f);
            var cam=view.AddComponent<ARCameraManager>();
            cam.requestedFacingDirection=CameraFacingDirection.World;
            view.AddComponent<ARCameraBackground>();
            var driver=view.AddComponent<TrackedPoseDriver>();
            var position=new InputAction("Camera position",binding:"<XRHMD>/centerEyePosition",expectedControlType:"Vector3");
            position.AddBinding("<HandheldARInputDevice>/devicePosition");
            var rotation=new InputAction("Camera rotation",binding:"<XRHMD>/centerEyeRotation",expectedControlType:"Quaternion");
            rotation.AddBinding("<HandheldARInputDevice>/deviceRotation");
            driver.positionInput=new InputActionProperty(position);
            driver.rotationInput=new InputActionProperty(rotation);
            driver.ignoreTrackingState=true;
            rig.Camera=Eye;
            rig.CameraFloorOffsetObject=offset;
            rig.CameraYOffset=0;
            planes=originRoot.AddComponent<ARPlaneManager>();
            planes.requestedDetectionMode=PlaneDetectionMode.Horizontal;
            rays=originRoot.AddComponent<ARRaycastManager>();
            clouds=originRoot.AddComponent<ARPointCloudManager>();
            anchors=originRoot.AddComponent<ARAnchorManager>();
            originRoot.SetActive(true);sessionRoot.SetActive(true);
        }
        void Update()
        {
            if(Step==Placement.Closed || Step==Placement.Problem)return;
            if(Step==Placement.Starting){
                if(Time.unscaledTime-started>65f && Application.isFocused)Fail("AR setup timed out. Check camera permission and Google Play Services for AR.");
                return;
            }
            if(Step==Placement.Anchoring && Time.unscaledTime-lockAt>7f){
                epoch++;
                if(anchor && anchors)anchors.TryRemoveAnchor(anchor);
                anchor=null;Retry("Hold your phone still and try locking again.");return;
            }
            if(ARSession.state==ARSessionState.Unsupported){Fail("This device could not start AR tracking.");return;}
            if(!Tracking){
                if(lostAt==0)lostAt=Time.unscaledTime;
                canPlace=false;savedPlane=null;ClearPatch();
                return;
            }
            if(Confirmed){
                var raw=RawPose;
                filtered=steady && lostAt==0?TableFrame.Steady(filtered,raw,Time.unscaledDeltaTime):raw;
                steady=true;
            }
            lostAt=0;
            if(Measuring){EdgeAim();return;}
            if(Step==Placement.Scan || Step==Placement.PointA || Step==Placement.PointB){
                canPlace=Spot(Eye.pixelRect.center,out aim,out var target);
                bool scanning=Step==Placement.Scan || Step==Placement.PointA && joining;
                if(scanning && !target){
                    var look=Eye.ScreenPointToRay(Eye.pixelRect.center);
                    FindPatch(look);
                    canPlace=PatchHit(look,out aim);
                }
                Approximate=scanning && canPlace && !target;
                if(Step==Placement.Scan && target && !NearbySpot(out _)){
                    savedPlane=target;savedAt=Time.unscaledTime;
                    savedLocal=target.transform.InverseTransformPoint(aim);
                }
            }
        }
        static bool Horizontal(ARPlane item)=>item && !item.subsumedBy &&
            item.alignment==PlaneAlignment.HorizontalUp && item.trackingState==TrackingState.Tracking;

        // ARCore often stops the reported polygon just inside a real edge.
        // Accept a narrow margin, with a smaller tolerance for a tiny plane.
        // Never project onto an infinite table, estimated depth or a screen.
        static bool NearBoundary(ARPlane plane,Vector3 position)
        {
            var loop=plane.boundary;
            if(!loop.IsCreated || loop.Length<3)return false;
            var local=plane.transform.InverseTransformPoint(position);
            var p=new Vector2(local.x,local.z);
            float margin=Mathf.Min(.045f,Mathf.Min(plane.extents.x,plane.extents.y)*.28f);
            Vector2 previous=loop[loop.Length-1];
            bool inside=false;
            for(int i=0;i<loop.Length;i++){
                Vector2 current=loop[i],edge=current-previous;
                float t=Mathf.Clamp01(Vector2.Dot(p-previous,edge)/Mathf.Max(.0000001f,edge.sqrMagnitude));
                if((p-previous-edge*t).sqrMagnitude<=margin*margin)return true;
                if((current.y>p.y)!=(previous.y>p.y) && p.x<previous.x+(p.y-previous.y)*edge.x/edge.y)
                    inside=!inside;
                previous=current;
            }
            return inside;
        }
        bool Hit(Vector2 screen,out Vector3 pos,out ARPlane plane)
        {
            pos=default;plane=null;
            if(!Ready || !rays || !planes)return false;
            float nearest=6.01f;
            if(rays.subsystem!=null && rays.subsystem.running &&
                rays.Raycast(screen,hits,TrackableType.PlaneWithinPolygon)){
                foreach(var hit in hits){
                    var candidate=planes.GetPlane(hit.trackableId);
                    if(!Horizontal(candidate) || hit.distance<.12f || hit.distance>6f || hit.distance>=nearest)continue;
                    pos=hit.pose.position;plane=candidate;nearest=hit.distance;
                }
            }
            var ray=Eye.ScreenPointToRay(screen);
            if(ray.direction.y>-.075f)return plane;
            foreach(var candidate in planes.trackables){
                if(!Horizontal(candidate) || candidate==plane)continue;
                if(!candidate.infinitePlane.Raycast(ray,out float distance))continue;
                var p=ray.GetPoint(distance);
                float range=Vector3.Distance(Eye.transform.position,p);
                if(range<.12f || range>6 || range>=nearest || !NearBoundary(candidate,p))continue;
                pos=p;plane=candidate;nearest=range;
            }
            if(!plane && PatchHit(ray,out var found)){pos=found;return true;}
            return plane;
        }
        bool Spot(Vector2 screen,out Vector3 p,out ARPlane plane){
            // After selecting a level there is no need to discover another plane.
            // Project both reference taps onto it, even near a real edge where
            // a new raycast could see the floor instead of the desk.
            plane=null;
            if(Step==Placement.PointB || Step==Placement.PointA && !joining)
                return SurfaceFit.Level(Eye.ScreenPointToRay(screen),Step==Placement.PointB?A.y:pose.position.y,out p);
            return Hit(screen,out p,out plane);
        }
        // Losing the centre ray for an instant should not lose a real surface.
        // Only offer a point that can still be verified on its tracked plane.
        // Never substitute this point for a guest's landmark or an arbitrary tap.
        public bool NearbySpot(out Vector3 spot){
            spot=default;
            if(Step!=Placement.Scan || !Ready || !planes || !planes.enabled ||
                Time.unscaledTime-savedAt>3 || !Horizontal(savedPlane))return false;
            Vector3 p=savedPlane.transform.TransformPoint(savedLocal);
            // Looking just past a desk often yields a valid floor hit. Keep
            // the recently aimed-at desk available while it is in view. A
            // direct tap on a different surface still selects that surface.
            if(canPlace && aim.y>=p.y-.08f)return false;
            Vector3 v=Eye.WorldToViewportPoint(p);
            if(v.z<.12f || v.z>6 || v.x<.13f || v.x>.87f || v.y<.23f || v.y>.77f ||
               !NearBoundary(savedPlane,p))return false;
            var pixel=Eye.WorldToScreenPoint(p);
            if(!Hit(pixel,out var check,out var plane) || plane!=savedPlane ||
               (check-p).sqrMagnitude>.025f*.025f)return false;
            spot=check;return true;
        }
        public void UseNearbySpot(){
            if(NearbySpot(out var p))PreviewAt(p);
        }
        public void DragPreview(Vector2 previous,Vector2 current){
            if(Step!=Placement.Adjust || !Ready)return;
            if(SurfaceFit.Drag(Eye.ScreenPointToRay(previous),Eye.ScreenPointToRay(current),pose.position,out var p))
                pose.position=p;
        }
        public void ManualPlacement(){
            if(!joining || !Displaying || Step==Placement.Anchoring)return;
            byHand=true;measured=false;canPlace=false;warning=null;Layout=(float[])received.Clone();Step=Placement.Scan;
        }
        public void SwapEnds(){
            if(!joining || Step!=Placement.Review || !Ready)return;
            (A,B)=(B,A);pose=TableFrame.Resolve(A,B,received);
        }
        public void FineTune(Vector2 before,Vector2 now){
            if(!Ready || !joining || Step!=Placement.Review)return;
            var plane=new Plane(Vector3.up,pose.position);
            var r1=Eye.ScreenPointToRay(before);
            var r2=Eye.ScreenPointToRay(now);
            if(!plane.Raycast(r1,out float a) || !plane.Raycast(r2,out float b) || a>6 || b>6)return;
            Vector3 delta=TableFrame.Flat(r2.GetPoint(b)-r1.GetPoint(a))*.68f;
            var centre=TableFrame.Resolve(A,B,received).position;
            pose.position=centre+Vector3.ClampMagnitude(pose.position+delta-centre,Mathf.Max(.18f,Width*.45f));
        }
        public void Tap(Vector2 point)
        {
            if(Ready && Measuring){EdgeTap(point);return;}
            if(!Ready || (Step!=Placement.Scan && Step!=Placement.PointA && Step!=Placement.PointB))return;
            if(!Spot(point,out var p,out _)){
                Hint(Step==Placement.PointB || Step==Placement.PointA && !joining?
                    "Look down at the same level as the mat.":"Move sideways to scan. Aim for a green circle.");
                return;
            }
            warning=null;
            if(Step==Placement.PointA){
                A=p;canPlace=false;Step=Placement.PointB;return;
            }
            if(Step==Placement.PointB){
                if(joining){
                    if(!TableFrame.Direction(A,p,received[1],out var aligned)){
                        Hint("Tap the host’s B near the blue arc, "+SpanCm+" cm from A.");return;
                    }
                    p=aligned;
                }else if(!TableFrame.Pair(A,p,0,out var issue)){Hint(issue);return;}
                B=p;
                if(joining){
                    pose=TableFrame.Resolve(A,B,received);
                    Layout=(float[])received.Clone();
                }else{
                    Layout=TableFrame.Encode(A,B,pose,Width);
                    if(Mathf.Abs(Layout[2])>5 || Mathf.Abs(Layout[3])>5){
                        Hint("Choose a point closer to the ring.");Step=Placement.PointA;return;
                    }
                }
                Step=Placement.Review;return;
            }
            PreviewAt(p);
        }
        void PreviewAt(Vector3 p){
            savedPlane=null;warning=null;
            Vector3 to=TableFrame.Flat(p-Eye.transform.position);
            if(to.sqrMagnitude<.001f)to=TableFrame.Flat(Eye.transform.forward);
            if(to.sqrMagnitude<.001f)to=Vector3.forward;
            pose=new Pose(p,Quaternion.LookRotation(to.normalized));
            Step=Placement.Adjust;
        }
        public void TransformPreview(float scale,float degrees)
        {
            if((Step!=Placement.Adjust && !(joining && Step==Placement.Review)) ||
               !Ready || !float.IsFinite(scale) || !float.IsFinite(degrees))return;
            if(!joining)Width=Mathf.Clamp(Width*Mathf.Clamp(scale,.75f,1.33f),TableFrame.MinWidth,TableFrame.MaxWidth);
            pose.rotation=Quaternion.AngleAxis(degrees,Vector3.up)*pose.rotation;
        }
        public void Confirm()
        {
            if(!Ready)return;
            if(Step==Placement.Adjust && publish){
                if(!measured){canPlace=false;Step=Placement.PointA;return;}
                Layout=TableFrame.Encode(A,B,pose,Width);Layout[1]=EdgeLength;
                if(Mathf.Max(Mathf.Abs(Layout[2]),Mathf.Abs(Layout[3]))>5){Hint("Move the ring closer to the marked edge.");return;}
            }
            if(Step!=Placement.Adjust && Step!=Placement.Review)return;
            if(Layout==null)Layout=joining?(float[])received.Clone():new[]{Width,0,0,0,0};
            Step=Placement.Anchoring;lockAt=Time.unscaledTime;
            Lock(epoch);
        }
        async void Lock(int ticket)
        {
            try{
                ARAnchor next=null;
                if(!anchors || anchors.subsystem==null || !anchors.subsystem.running){
                    Retry("Wait for tracking to settle.");return;
                }
                // Use the same local session anchor on both sides. Attaching a
                // ring to an early plane makes it inherit later plane refinements.
                var result=await anchors.TryAddAnchorAsync(pose);
                if(result.status.IsSuccess())next=result.value;
                if(epoch!=ticket || Step!=Placement.Anchoring){
                    if(next && anchors)anchors.TryRemoveAnchor(next);return;
                }
                if(!next){Retry("The anchor didn't lock. Scan the surface again.");return;}
                anchor=next;
                anchorOffset=anchor.transform.InverseTransformPoint(pose.position);
                anchorRotation=Quaternion.Inverse(anchor.transform.rotation)*pose.rotation;
                StartCoroutine(SettleAnchor(ticket));
            }catch(Exception){if(ticket==epoch)Retry("Could not create an anchor. Try a more detailed surface.");}
        }
        IEnumerator SettleAnchor(int ticket){
            float held=0;
            Pose start=default;
            while(ticket==epoch && Step==Placement.Anchoring){
                if(!anchor){Retry("Lost the anchor. Scan a little more of the table.");yield break;}
                if(!Ready || anchor.trackingState!=TrackingState.Tracking)held=0;
                else{
                    var now=new Pose(anchor.transform.position,anchor.transform.rotation);
                    if(held==0 || (now.position-start.position).sqrMagnitude>.011f*.011f ||
                       Quaternion.Angle(now.rotation,start.rotation)>1.25f){
                        start=now;held=Time.unscaledTime;
                    }
                    if(Time.unscaledTime-held>=.33f){
                        Step=Placement.Locked;filtered=RawPose;steady=true;lostAt=0;
                        // Continue tracking the camera and one anchor. The table,
                        // raycasts and sparse points are no longer needed.
                        Detectors(false);yield break;
                    }
                }
                yield return null;
            }
        }
        void Retry(string issue){Step=Pairs && !(publish && measured)?Placement.Review:Placement.Adjust;Hint(issue);}
        public void ResetPoints()
        {
            if(!Displaying || Step==Placement.Anchoring)return;
            if(anchor && anchors)anchors.TryRemoveAnchor(anchor);
            anchor=null;savedPlane=null;canPlace=false;warning=null;Layout=null;lostAt=0;steady=false;ShowGuide=false;measured=false;Detectors(true);
            Step=joining && Pairs?Placement.PointA:Placement.Scan;
        }
        public void BackOne(){
            warning=null;canPlace=false;
            if(Step==Placement.EdgeB){Step=Placement.EdgeA;return;}
            if(Step==Placement.EdgeSize || Step==Placement.EdgeA){ResetPoints();return;}
            if(measured){measured=false;Layout=null;Step=Placement.EdgeA;return;}
            if(Step==Placement.Review || Step==Placement.PointB){Step=Placement.PointA;Layout=null;}
            else if(Step==Placement.PointA && !joining)Step=Placement.Adjust;
            else if(byHand){byHand=false;ResetPoints();}
            else ResetPoints();
        }
        void Hint(string hint){warning=hint;hintUntil=Time.unscaledTime+2.7f;}
        public string Guidance
        {
            get{
                if(Step==Placement.Problem)return Problem;
                if(Step==Placement.Starting)return "Starting the rear camera…";
                if(!Ready)return ARSession.notTrackingReason switch{
                    NotTrackingReason.InsufficientLight=>"Find a better-lit area.",
                    NotTrackingReason.InsufficientFeatures=>"Look for texture or a distinct edge.",
                    NotTrackingReason.ExcessiveMotion=>"Slow down and hold the phone steady.",
                    NotTrackingReason.Relocalizing=>"Return to the last good view of the table.",
                    NotTrackingReason.CameraUnavailable=>"Camera busy. Close other camera apps.",
                    _=>"Move slowly across a well-lit surface."
                };
                if(Confirmed && !Tracking)return "Tracking lost. Look back at the original surface.";
                if(!string.IsNullOrEmpty(warning) && hintUntil>Time.unscaledTime)return warning;
                if(Measuring){
                    if(Step==Placement.EdgeA)return joining?"Tap the host’s A. Keep both ends in view.":"Tap one end. Keep the whole edge in view.";
                    return "Hold still. Tap the other end at B.";
                }
                if(!canPlace && (Step==Placement.PointA && !joining || Step==Placement.PointB))
                    return "Tilt down to see the same level as the mat.";
                if(Approximate && (Step==Placement.Scan || Step==Placement.PointA))
                    return Step==Placement.Scan?"Level patch found. Check the height before locking.":"Mark A on this level patch.";
                if(!canPlace && (Step==Placement.Scan || Step==Placement.PointA && joining) && Time.unscaledTime-started>6){
                    return ((int)((Time.unscaledTime-started)/4))%2==0?
                        "Tilt down and move sideways about 20 cm.":"Try the edge option on a plain surface.";
                }
                return Step switch{
                    Placement.Scan=>canPlace?byHand?"Tap where the host placed the centre.":"Surface found. Tap the table or use the crosshair.":"Move sideways over a desk or floor.",
                    Placement.Adjust=>joining?"Drag on this level. Twist to rotate.":"Drag on this level. Pinch to size. Twist to rotate.",
                    Placement.PointA=>joining?"Tap A first. Match the host’s gold pin.":"For A, tap a book corner or a tile joint.",
                    Placement.PointB=>joining?"Tap the host’s B near the blue arc, "+SpanCm+" cm from A.":"Tap B along the same edge, on this level.",
                    Placement.Review=>joining?"Drag to fine-tune. Twist to line up the sides.":"Check the ring. Show A and B in the lobby.",
                    Placement.Anchoring=>"Hold still while the ring settles…",
                    _=>"Ring locked"
                };
            }
        }
        void Fail(string reason){
            End();Problem=reason;Step=Placement.Problem;
        }
        void ReleaseProvider(){
            if(!providerBusy && manager && manager.isInitializationComplete)manager.DeinitializeLoader();
        }
        public void End()
        {
            epoch++;
            // ARAnchor.OnDisable talks to its manager. Disable the anchor
            // while the manager and its subsystem are still alive.
            if(anchor && anchors && anchors.isActiveAndEnabled)anchor.gameObject.SetActive(false);
            anchor=null;savedPlane=null;
            if(originRoot){originRoot.SetActive(false);Destroy(originRoot);}
            if(sessionRoot){sessionRoot.SetActive(false);Destroy(sessionRoot);}
            ReleaseProvider();
            Eye=null;planes=null;rays=null;clouds=null;anchors=null;arSession=null;ClearPatch();
            lostAt=0;canPlace=false;warning=null;ShowGuide=false;steady=false;Step=Placement.Closed;
        }
        void OnApplicationQuit(){End();}
        void OnDestroy(){End();}
    }
}
