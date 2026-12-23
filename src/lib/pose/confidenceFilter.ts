import { MIN_CONFIDENCE, MIN_VISIBILITY_FOR_REP_COUNTING } from '@/data/constants';
import type { Landmark } from '@/types/pose';

/** Check if a landmark has sufficient confidence for use in analysis */
export function isLandmarkConfident(landmark: Landmark): boolean {
  return landmark.visibility >= MIN_CONFIDENCE;
}

/** Check if landmark has sufficient visibility for reliable rep counting */
export function isLandmarkUsableForRepCounting(landmark: Landmark): boolean {
  return landmark.visibility >= MIN_VISIBILITY_FOR_REP_COUNTING;
}

/** Check if all three landmarks in a joint triplet are confident */
export function areJointLandmarksConfident(
  landmarks: Landmark[],
  proximal: number,
  vertex: number,
  distal: number,
  strict: boolean = false,
): boolean {
  const a = landmarks[proximal];
  const b = landmarks[vertex];
  const c = landmarks[distal];
  if (!a || !b || !c) return false;
  const checker = strict ? isLandmarkUsableForRepCounting : isLandmarkConfident;
  return checker(a) && checker(b) && checker(c);
}

/** Get the minimum confidence score across three landmarks */
export function getJointConfidence(
  landmarks: Landmark[],
  proximal: number,
  vertex: number,
  distal: number,
): number {
  const a = landmarks[proximal];
  const b = landmarks[vertex];
  const c = landmarks[distal];
  if (!a || !b || !c) return 0;
  return Math.min(a.visibility, b.visibility, c.visibility);
}
