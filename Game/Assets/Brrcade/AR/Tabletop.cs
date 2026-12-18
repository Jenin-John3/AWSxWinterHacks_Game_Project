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
    public enum Placement { Closed, Starting, Scan, Adjust, PointA, PointB, Review, Anchoring, Locked, Problem }

    // All tracking data belongs to the local AR session. Only five numbers
    // describing the ring relative to two chosen points cross the network.
    public sealed class Tabletop : MonoBehaviour
    {
        GameObject sessionRoot,originRoot;
        XRManagerSettings manager;
        ARSession arSession;
        ARPlaneManager planes;
        ARRaycastManager rays;
        ARAnchorManager anchors;
        ARAnchor anchor;
        ARPlane surface;
        readonly List<ARRaycastHit> hits=new List<ARRaycastHit>(12);
        Pose pose;
        Vector3 anchorOffset;
        Quaternion anchorRotation;
        int epoch;
        float hintUntil,lostAt,started;
        bool publish,joining,canPlace,providerBusy;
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
        public bool Pairs=>publish || (joining && received[1]>0);
        public bool Displaying=>Eye && Eye.isActiveAndEnabled && Step!=Placement.Closed && Step!=Placement.Problem;
        public bool Confirmed=>Step==Placement.Locked;
        public bool Ready=>Displaying && ARSession.state==ARSessionState.SessionTracking;
        public bool Tracking=>Ready && (!Confirmed || (anchor && anchor.trackingState==TrackingState.Tracking));
        public bool Visible=>Tracking && (Step==Placement.Adjust || Step==Placement.Review || Step==Placement.Locked ||
            Step==Placement.Anchoring || (!joining && (Step==Placement.PointA || Step==Placement.PointB)));
        public bool HasPlane=>canPlace;
        public bool LongLoss=>Confirmed && lostAt>0 && Time.unscaledTime-lostAt>4;
        public int SpanCm=>joining?Mathf.RoundToInt(received[1]*100):0;
        public Pose RingPose {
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
            publish=host;joining=layout!=null;
            received=layout;
            Width=joining?layout[0]:.52f;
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
            if(ARSession.state==ARSessionState.Unsupported){Fail("This device could not start AR tracking.");return;}
            if(!Tracking){
                if(lostAt==0)lostAt=Time.unscaledTime;
                canPlace=false;
                return;
            }
            lostAt=0;
            if(!Confirmed && Step!=Placement.Anchoring && Time.frameCount%4==0){
                canPlace=Hit(Eye.pixelRect.center,out _,out _);
            }
        }
        bool Hit(Vector2 screen,out Vector3 pos,out ARPlane plane)
        {
            pos=default;plane=null;
            if(!Ready || !rays || rays.subsystem==null || !rays.subsystem.running)return false;
            if(!rays.Raycast(screen,hits,TrackableType.PlaneWithinPolygon))return false;
            foreach(var hit in hits){
                var candidate=planes.GetPlane(hit.trackableId);
                if(!candidate || candidate.alignment!=PlaneAlignment.HorizontalUp ||
                   candidate.trackingState!=TrackingState.Tracking || hit.distance<.12f || hit.distance>6f)continue;
                pos=hit.pose.position;plane=candidate;return true;
            }
            return false;
        }
        public void Tap(Vector2 point,bool drag=false)
        {
            if(!Ready || (Step!=Placement.Scan && Step!=Placement.Adjust &&
                Step!=Placement.PointA && Step!=Placement.PointB))return;
            if(drag && Step!=Placement.Adjust)return;
            if(!Hit(point,out var p,out var plane)){
                if(!drag)Hint("Tap inside a detected flat surface.");
                return;
            }
            warning=null;
            if(Step==Placement.PointA){
                if(!joining && Mathf.Abs(p.y-pose.position.y)>.05f){Hint("Mark a point on the ring's surface.");return;}
                A=p;Step=Placement.PointB;return;
            }
            if(Step==Placement.PointB){
                if(!TableFrame.Pair(A,p,joining?received[1]:0,out var issue)){Hint(issue);return;}
                B=p;
                if(joining){
                    pose=TableFrame.Resolve(A,B,received);
                    surface=plane;Layout=(float[])received.Clone();
                }else{
                    Layout=TableFrame.Encode(A,B,pose,Width);
                    if(Mathf.Abs(Layout[2])>5 || Mathf.Abs(Layout[3])>5){
                        Hint("Choose a point closer to the ring.");Step=Placement.PointA;return;
                    }
                }
                Step=Placement.Review;return;
            }
            surface=plane;
            if(Step==Placement.Scan){
                Vector3 to=TableFrame.Flat(p-Eye.transform.position);
                if(to.sqrMagnitude<.001f)to=TableFrame.Flat(Eye.transform.forward);
                if(to.sqrMagnitude<.001f)to=Vector3.forward;
                pose.rotation=Quaternion.LookRotation(to.normalized);
            }
            pose.position=p;Step=Placement.Adjust;
        }
        public void TransformPreview(float scale,float degrees)
        {
            if(Step!=Placement.Adjust || !Ready || !float.IsFinite(scale) || !float.IsFinite(degrees))return;
            if(!joining)Width=Mathf.Clamp(Width*Mathf.Clamp(scale,.75f,1.33f),TableFrame.MinWidth,TableFrame.MaxWidth);
            pose.rotation=Quaternion.AngleAxis(degrees,Vector3.up)*pose.rotation;
        }
        public void Confirm()
        {
            if(!Ready)return;
            if(Step==Placement.Adjust && publish){Step=Placement.PointA;return;}
            if(Step!=Placement.Adjust && Step!=Placement.Review)return;
            if(Layout==null)Layout=new[]{Width,0,0,0,0};
            Step=Placement.Anchoring;
            Lock(epoch);
        }
        async void Lock(int ticket)
        {
            try{
                ARAnchor next=null;
                if(!anchors || anchors.subsystem==null || !anchors.subsystem.running){
                    Retry("Wait for tracking to settle.");return;
                }
                if(surface && surface.trackingState==TrackingState.Tracking && !surface.subsumedBy &&
                   (!joining || !Pairs)) next=anchors.AttachAnchor(surface,pose);
                if(!next){
                    var result=await anchors.TryAddAnchorAsync(pose);
                    if(result.status.IsSuccess())next=result.value;
                }
                if(epoch!=ticket || Step!=Placement.Anchoring){
                    if(next && anchors)anchors.TryRemoveAnchor(next);return;
                }
                if(!next){Retry("The anchor didn't lock. Scan the surface again.");return;}
                anchor=next;
                anchorOffset=anchor.transform.InverseTransformPoint(pose.position);
                anchorRotation=Quaternion.Inverse(anchor.transform.rotation)*pose.rotation;
                Step=Placement.Locked;
                lostAt=0;
            }catch(Exception){if(ticket==epoch)Retry("Could not create an anchor. Try a more detailed surface.");}
        }
        void Retry(string issue){Step=Pairs?Placement.Review:Placement.Adjust;Hint(issue);}
        public void ResetPoints()
        {
            if(!Displaying || Step==Placement.Anchoring)return;
            if(anchor && anchors)anchors.TryRemoveAnchor(anchor);
            anchor=null;warning=null;Layout=null;lostAt=0;
            Step=joining && Pairs?Placement.PointA:Placement.Scan;
        }
        public void BackOne(){
            warning=null;
            if(Step==Placement.Review || Step==Placement.PointB){Step=Placement.PointA;Layout=null;}
            else if(Step==Placement.PointA && !joining)Step=Placement.Adjust;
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
                return Step switch{
                    Placement.Scan=>canPlace?"Surface found. Tap to place the ring.":"Scan more of the table or floor.",
                    Placement.Adjust=>joining?"Drag to move. Twist to rotate.":"Drag to move. Pinch to size. Twist to rotate.",
                    Placement.PointA=>joining?"Tap the host's first point, A.":"Tap point A, a detail friends can find.",
                    Placement.PointB=>joining?"Tap point B, about "+SpanCm+" cm from A.":"Tap point B on the same surface, away from A.",
                    Placement.Review=>joining?"Check the ring against the host's view.":"Show your friends A, then B. Remember the order.",
                    Placement.Anchoring=>"Locking the ring to the surface…",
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
            anchor=null;surface=null;
            if(originRoot){originRoot.SetActive(false);Destroy(originRoot);}
            if(sessionRoot){sessionRoot.SetActive(false);Destroy(sessionRoot);}
            ReleaseProvider();
            Eye=null;planes=null;rays=null;anchors=null;arSession=null;
            lostAt=0;canPlace=false;warning=null;Step=Placement.Closed;
        }
        void OnApplicationQuit(){End();}
        void OnDestroy(){End();}
    }
}
