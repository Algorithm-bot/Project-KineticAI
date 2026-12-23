import { describe, it } from 'vitest';
import { computeJointAngles } from '@/lib/analysis/jointAngleEngine';
import { JOINT_PAIRS } from '@/data/constants';
import { LandmarkIndex } from '@/types/pose';

function createBasePose() {
  const pose: any[] = new Array(33).fill(null).map(() => ({
    x: 0.5, y: 0.5, z: 0, visibility: 0.95,
  }));

  // Segment lengths (normalized to body height)
  const lengths = {
    head: 0.12,
    neck: 0.05,
    shoulder: 0.18,
    upperArm: 0.18,
    lowerArm: 0.16,
    torso: 0.25,
    upperLeg: 0.24,
    lowerLeg: 0.24,
    foot: 0.08,
  };

  const groundY = 0.95;
  const centerX = 0.5;

  // Feet
  pose[LandmarkIndex.LEFT_HEEL] = { x: centerX - 0.08, y: groundY, z: -0.02, visibility: 0.9 };
  pose[LandmarkIndex.RIGHT_HEEL] = { x: centerX + 0.08, y: groundY, z: 0.02, visibility: 0.9 };
  pose[LandmarkIndex.LEFT_FOOT_INDEX] = { x: centerX - 0.09, y: groundY + 0.02, z: -0.02, visibility: 0.9 };
  pose[LandmarkIndex.RIGHT_FOOT_INDEX] = { x: centerX + 0.09, y: groundY + 0.02, z: 0.02, visibility: 0.9 };

  // Ankles
  pose[LandmarkIndex.LEFT_ANKLE] = { x: centerX - 0.08, y: groundY - lengths.lowerLeg, z: -0.02, visibility: 0.95 };
  pose[LandmarkIndex.RIGHT_ANKLE] = { x: centerX + 0.08, y: groundY - lengths.lowerLeg, z: 0.02, visibility: 0.95 };

  // Knees (straight legs = 180°)
  pose[LandmarkIndex.LEFT_KNEE] = { x: centerX - 0.08, y: groundY - lengths.lowerLeg - lengths.upperLeg, z: -0.02, visibility: 0.95 };
  pose[LandmarkIndex.RIGHT_KNEE] = { x: centerX + 0.08, y: groundY - lengths.lowerLeg - lengths.upperLeg, z: 0.02, visibility: 0.95 };

  // Hips
  const hipY = groundY - lengths.lowerLeg - lengths.upperLeg;
  pose[LandmarkIndex.LEFT_HIP] = { x: centerX - 0.08, y: hipY, z: -0.05, visibility: 0.95 };
  pose[LandmarkIndex.RIGHT_HIP] = { x: centerX + 0.08, y: hipY, z: 0.05, visibility: 0.95 };

  // Shoulders
  const shoulderY = hipY - lengths.torso;
  pose[LandmarkIndex.LEFT_SHOULDER] = { x: centerX - 0.18, y: shoulderY, z: -0.05, visibility: 0.95 };
  pose[LandmarkIndex.RIGHT_SHOULDER] = { x: centerX + 0.18, y: shoulderY, z: 0.05, visibility: 0.95 };

  // Elbows (arms at sides, extended)
  pose[LandmarkIndex.LEFT_ELBOW] = {
    x: centerX - 0.18 - lengths.upperArm,
    y: shoulderY,
    z: -0.1,
    visibility: 0.95
  };
  pose[LandmarkIndex.RIGHT_ELBOW] = {
    x: centerX + 0.18 + lengths.upperArm,
    y: shoulderY,
    z: 0.1,
    visibility: 0.95
  };

  // Wrists
  pose[LandmarkIndex.LEFT_WRIST] = {
    x: centerX - 0.18 - lengths.upperArm - lengths.lowerArm,
    y: shoulderY,
    z: -0.15,
    visibility: 0.95
  };
  pose[LandmarkIndex.RIGHT_WRIST] = {
    x: centerX + 0.18 + lengths.upperArm + lengths.lowerArm,
    y: shoulderY,
    z: 0.15,
    visibility: 0.95
  };

  // Head
  pose[LandmarkIndex.NOSE] = { x: centerX, y: shoulderY - lengths.neck - lengths.head/2, z: 0, visibility: 0.95 };
  pose[LandmarkIndex.LEFT_EYE] = { x: centerX - 0.02, y: shoulderY - lengths.neck - lengths.head/3, z: -0.02, visibility: 0.9 };
  pose[LandmarkIndex.RIGHT_EYE] = { x: centerX + 0.02, y: shoulderY - lengths.neck - lengths.head/3, z: 0.02, visibility: 0.9 };
  pose[LandmarkIndex.LEFT_EAR] = { x: centerX - 0.04, y: shoulderY - lengths.neck - lengths.head/3, z: -0.05, visibility: 0.85 };
  pose[LandmarkIndex.RIGHT_EAR] = { x: centerX + 0.04, y: shoulderY - lengths.neck - lengths.head/3, z: 0.05, visibility: 0.85 };

  return pose;
}

describe('Debug Base Pose Angles', () => {
  it('shows base pose angles', () => {
    const pose = createBasePose();
    const angles = computeJointAngles(pose, JOINT_PAIRS);

    console.log('\n=== BASE POSE ANGLES ===');
    angles.forEach(a => console.log(`  ${a.name}: ${a.angle.toFixed(1)}°`));

    // Check specific ones
    const leftElbow = angles.find(a => a.name === 'Left Elbow');
    const leftKnee = angles.find(a => a.name === 'Left Knee');
    const leftHip = angles.find(a => a.name === 'Left Hip');
    const leftShoulder = angles.find(a => a.name === 'Left Shoulder');

    console.log('\nKey angles:');
    console.log(`  Left Elbow: ${leftElbow?.angle.toFixed(1)}°`);
    console.log(`  Left Knee: ${leftKnee?.angle.toFixed(1)}°`);
    console.log(`  Left Hip: ${leftHip?.angle.toFixed(1)}°`);
    console.log(`  Left Shoulder: ${leftShoulder?.angle.toFixed(1)}°`);
  });
});