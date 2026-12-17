import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
export async function loadDetector(silhouette = false, count = 2) {
  const files = await FilesetResolver.forVisionTasks("/vision");
  return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: "/vision/pose.task", delegate: "CPU" },
    runningMode: "VIDEO",
    numPoses: count,
    outputSegmentationMasks: silhouette,
    minPoseDetectionConfidence: 0.55,
    minPosePresenceConfidence: 0.52,
    minTrackingConfidence: 0.52,
  });
}
