import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
export async function loadDetector(silhouette = false) {
  const files = await FilesetResolver.forVisionTasks("/vision");
  return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: "/vision/pose.task", delegate: "CPU" },
    runningMode: "VIDEO",
    numPoses: 2,
    outputSegmentationMasks: silhouette,
    minPoseDetectionConfidence: 0.55,
    minPosePresenceConfidence: 0.52,
    minTrackingConfidence: 0.52,
  });
}
