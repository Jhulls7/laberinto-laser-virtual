import type { RawLandmark } from '../core/types';

export const POSE_LANDMARKS = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

export const BODY_SEGMENTS: ReadonlyArray<readonly [string, number, number]> = [
  ['shoulder-line', POSE_LANDMARKS.leftShoulder, POSE_LANDMARKS.rightShoulder],
  ['left-upper-arm', POSE_LANDMARKS.leftShoulder, POSE_LANDMARKS.leftElbow],
  ['left-forearm', POSE_LANDMARKS.leftElbow, POSE_LANDMARKS.leftWrist],
  ['right-upper-arm', POSE_LANDMARKS.rightShoulder, POSE_LANDMARKS.rightElbow],
  ['right-forearm', POSE_LANDMARKS.rightElbow, POSE_LANDMARKS.rightWrist],
  ['left-torso', POSE_LANDMARKS.leftShoulder, POSE_LANDMARKS.leftHip],
  ['right-torso', POSE_LANDMARKS.rightShoulder, POSE_LANDMARKS.rightHip],
  ['hip-line', POSE_LANDMARKS.leftHip, POSE_LANDMARKS.rightHip],
  ['left-thigh', POSE_LANDMARKS.leftHip, POSE_LANDMARKS.leftKnee],
  ['left-shin', POSE_LANDMARKS.leftKnee, POSE_LANDMARKS.leftAnkle],
  ['right-thigh', POSE_LANDMARKS.rightHip, POSE_LANDMARKS.rightKnee],
  ['right-shin', POSE_LANDMARKS.rightKnee, POSE_LANDMARKS.rightAnkle],
];

export function landmarkConfidence(landmark: RawLandmark | undefined): number {
  if (!landmark) return 0;
  const visibility = typeof landmark.visibility === 'number' ? landmark.visibility : 1;
  const presence = typeof landmark.presence === 'number' ? landmark.presence : visibility;
  return Math.min(visibility, presence);
}

export function isFiniteLandmark(landmark: RawLandmark | undefined): boolean {
  return Boolean(landmark && Number.isFinite(landmark.x) && Number.isFinite(landmark.y));
}
