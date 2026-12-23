/**
 * Synthetic Landmark Generator for Exercise Detection Testing
 *
 * Generates MediaPipe-style landmark sequences that produce correct joint angles
 * using anatomically correct 3D geometry.
 *
 * Approach: Base standing pose + target exercise poses, linearly interpolated.
 * Target poses are manually tuned to produce correct angles.
 */

import type { Landmark } from '@/types/pose';
import { LandmarkIndex } from '@/types/pose';
import { calculateAngle3D } from '@/lib/utils/math';

/**
 * Creates a base standing pose with anatomically correct proportions
 * MediaPipe coordinates: x,y in [0,1] (0=left/top), z is depth
 * y increases DOWNWARD (image coordinates)
 */
function createBasePose(): Landmark[] {
  const pose: Landmark[] = new Array(33).fill(null).map(() => ({
    x: 0.5, y: 0.5, z: 0, visibility: 0.95,
  }));

  // Segment lengths (normalized to body height ≈ 1.0)
  const L = {
    head: 0.10,
    neck: 0.05,
    shoulderWidth: 0.18,
    upperArm: 0.18,
    lowerArm: 0.16,
    torso: 0.25,
    upperLeg: 0.24,
    lowerLeg: 0.24,
    foot: 0.08,
  };

  // Build from ground up (y increases downward)
  const groundY = 0.95; // heel position
  const centerX = 0.5;
  const sideOffset = 0.08; // hip/knee/ankle horizontal offset from center
  const shoulderOffset = 0.18; // shoulder horizontal offset

  // ============================================================
  // RIGHT LEG (x > center)
  // ============================================================
  const rightHeelX = centerX + sideOffset;
  pose[LandmarkIndex.RIGHT_HEEL] = { x: rightHeelX, y: groundY, z: 0.02, visibility: 0.9 };
  pose[LandmarkIndex.RIGHT_FOOT_INDEX] = { x: rightHeelX + 0.02, y: groundY + L.foot, z: 0.02, visibility: 0.9 };

  const rightAnkleY = groundY - L.foot; // ankle above heel
  pose[LandmarkIndex.RIGHT_ANKLE] = { x: rightHeelX, y: rightAnkleY, z: 0.02, visibility: 0.95 };

  const rightKneeY = rightAnkleY - L.lowerLeg; // knee above ankle
  pose[LandmarkIndex.RIGHT_KNEE] = { x: rightHeelX, y: rightKneeY, z: 0.02, visibility: 0.95 };

  const rightHipY = rightKneeY - L.upperLeg; // hip above knee
  pose[LandmarkIndex.RIGHT_HIP] = { x: rightHeelX, y: rightHipY, z: 0.05, visibility: 0.95 };

  // ============================================================
  // LEFT LEG (x < center) - MIRROR
  // ============================================================
  const leftHeelX = centerX - sideOffset;
  pose[LandmarkIndex.LEFT_HEEL] = { x: leftHeelX, y: groundY, z: -0.02, visibility: 0.9 };
  pose[LandmarkIndex.LEFT_FOOT_INDEX] = { x: leftHeelX - 0.02, y: groundY + L.foot, z: -0.02, visibility: 0.9 };

  const leftAnkleY = groundY - L.foot;
  pose[LandmarkIndex.LEFT_ANKLE] = { x: leftHeelX, y: leftAnkleY, z: -0.02, visibility: 0.95 };

  const leftKneeY = leftAnkleY - L.lowerLeg;
  pose[LandmarkIndex.LEFT_KNEE] = { x: leftHeelX, y: leftKneeY, z: -0.02, visibility: 0.95 };

  const leftHipY = leftKneeY - L.upperLeg;
  pose[LandmarkIndex.LEFT_HIP] = { x: leftHeelX, y: leftHipY, z: -0.05, visibility: 0.95 };

  // ============================================================
  // TORSO & SHOULDERS
  // ============================================================
  const shoulderY = leftHipY - L.torso; // shoulders above hips
  pose[LandmarkIndex.LEFT_SHOULDER] = { x: centerX - shoulderOffset, y: shoulderY, z: -0.05, visibility: 0.95 };
  pose[LandmarkIndex.RIGHT_SHOULDER] = { x: centerX + shoulderOffset, y: shoulderY, z: 0.05, visibility: 0.95 };

  // ============================================================
  // ARMS (at sides, extended downward)
  // ============================================================
  // Left arm
  const leftElbowY = shoulderY + L.upperArm; // elbow below shoulder
  pose[LandmarkIndex.LEFT_ELBOW] = {
    x: centerX - shoulderOffset, y: leftElbowY, z: -0.1, visibility: 0.95
  };
  const leftWristY = leftElbowY + L.lowerArm; // wrist below elbow
  pose[LandmarkIndex.LEFT_WRIST] = {
    x: centerX - shoulderOffset, y: leftWristY, z: -0.15, visibility: 0.95
  };

  // Right arm
  const rightElbowY = shoulderY + L.upperArm;
  pose[LandmarkIndex.RIGHT_ELBOW] = {
    x: centerX + shoulderOffset, y: rightElbowY, z: 0.1, visibility: 0.95
  };
  const rightWristY = rightElbowY + L.lowerArm;
  pose[LandmarkIndex.RIGHT_WRIST] = {
    x: centerX + shoulderOffset, y: rightWristY, z: 0.15, visibility: 0.95
  };

  // ============================================================
  // HEAD
  // ============================================================
  const headTopY = shoulderY - L.neck - L.head;
  pose[LandmarkIndex.NOSE] = { x: centerX, y: headTopY + L.head * 0.6, z: 0, visibility: 0.95 };
  pose[LandmarkIndex.LEFT_EYE] = { x: centerX - 0.02, y: headTopY + L.head * 0.3, z: -0.02, visibility: 0.9 };
  pose[LandmarkIndex.RIGHT_EYE] = { x: centerX + 0.02, y: headTopY + L.head * 0.3, z: 0.02, visibility: 0.9 };
  pose[LandmarkIndex.LEFT_EAR] = { x: centerX - 0.04, y: headTopY + L.head * 0.3, z: -0.05, visibility: 0.85 };
  pose[LandmarkIndex.RIGHT_EAR] = { x: centerX + 0.04, y: headTopY + L.head * 0.3, z: 0.05, visibility: 0.85 };

  return pose;
}

/**
 * Interpolate between two poses
 */
function interpolatePose(poseA: Landmark[], poseB: Landmark[], t: number): Landmark[] {
  return poseA.map((a, i) => {
    const b = poseB[i];
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
      visibility: a.visibility,
    };
  });
}

/**
 * Create target pose for bicep curl (progress = 1, fully curled)
 * Base pose has Left Elbow ~178°, target should have ~35°
 */
function createBicepCurlTargetPose(basePose: Landmark[], side: 'left' | 'right' = 'left'): Landmark[] {
  const pose = basePose.map(p => ({ ...p }));

  const shoulderIdx = side === 'left' ? LandmarkIndex.LEFT_SHOULDER : LandmarkIndex.RIGHT_SHOULDER;
  const elbowIdx = side === 'left' ? LandmarkIndex.LEFT_ELBOW : LandmarkIndex.RIGHT_ELBOW;
  const wristIdx = side === 'left' ? LandmarkIndex.LEFT_WRIST : LandmarkIndex.RIGHT_WRIST;

  const shoulder = pose[shoulderIdx];
  const sideSign = side === 'left' ? -1 : 1;

  // Curled position: elbow higher, wrist closer to shoulder
  // These positions produce ~35° elbow angle at progress=1
  pose[elbowIdx] = {
    x: shoulder.x + sideSign * 0.08,
    y: shoulder.y - 0.03,  // elbow above shoulder
    z: shoulder.z + sideSign * 0.12,
    visibility: 0.95,
  };

  pose[wristIdx] = {
    x: shoulder.x + sideSign * 0.03,
    y: shoulder.y - 0.05,  // wrist above shoulder
    z: shoulder.z + sideSign * 0.05,
    visibility: 0.95,
  };

  return pose;
}

/**
 * Create target pose for deep squat (progress = 1)
 * Base pose has Left Knee ~173°, target should have ~70°
 */
function createSquatTargetPose(basePose: Landmark[]): Landmark[] {
  const pose = basePose.map(p => ({ ...p }));
  const L = { upperLeg: 0.24, lowerLeg: 0.24, torso: 0.25, foot: 0.08 };
  const groundY = 0.95;
  const sideOffset = 0.08;
  const centerX = 0.5;
  const shoulderOffset = 0.18;

  // Target knee angle ~70°
  // For 70° knee angle with upperLeg=0.24, lowerLeg=0.24:
  // knee is forward of ankle by ~lowerLeg * sin(70°) ≈ 0.226
  // knee is above ankle by ~lowerLeg * cos(70°) ≈ 0.082
  const kneeForward = 0.08; // knee forward of ankle
  const kneeHeight = L.lowerLeg * Math.cos(70 * Math.PI / 180); // ≈ 0.082

  // Left leg
  const leftHeelX = centerX - sideOffset;
  const leftAnkleX = leftHeelX;
  const leftAnkleY = groundY - L.foot;

  const leftKneeX = leftAnkleX + kneeForward;
  const leftKneeY = leftAnkleY - kneeHeight;

  // Hip position for ~75° hip angle
  // hip is above knee by upperLeg * cos(75°) ≈ 0.062
  // hip is behind knee by upperLeg * sin(75°) * 0.5 ≈ 0.116 (forward lean)
  const hipVertFromKnee = L.upperLeg * Math.cos(75 * Math.PI / 180);
  const hipHorizFromKnee = L.upperLeg * Math.sin(75 * Math.PI / 180) * 0.5;

  const leftHipX = leftKneeX - hipHorizFromKnee;
  const leftHipY = leftKneeY - hipVertFromKnee;

  pose[LandmarkIndex.LEFT_KNEE] = { x: leftKneeX, y: leftKneeY, z: -0.02, visibility: 0.95 };
  pose[LandmarkIndex.LEFT_HIP] = { x: leftHipX, y: leftHipY, z: -0.05, visibility: 0.95 };
  pose[LandmarkIndex.LEFT_ANKLE] = { x: leftAnkleX, y: leftAnkleY, z: -0.02, visibility: 0.95 };
  pose[LandmarkIndex.LEFT_HEEL] = { x: leftHeelX, y: groundY, z: -0.02, visibility: 0.9 };
  pose[LandmarkIndex.LEFT_FOOT_INDEX] = { x: leftHeelX - 0.02, y: groundY + L.foot, z: -0.02, visibility: 0.9 };

  // Right leg (mirror)
  const rightHeelX = centerX + sideOffset;
  const rightAnkleX = rightHeelX;
  const rightAnkleY = groundY - L.foot;

  const rightKneeX = rightAnkleX - kneeForward;
  const rightKneeY = rightAnkleY - kneeHeight;

  const rightHipX = rightKneeX + hipHorizFromKnee;
  const rightHipY = rightKneeY - hipVertFromKnee;

  pose[LandmarkIndex.RIGHT_KNEE] = { x: rightKneeX, y: rightKneeY, z: 0.02, visibility: 0.95 };
  pose[LandmarkIndex.RIGHT_HIP] = { x: rightHipX, y: rightHipY, z: 0.05, visibility: 0.95 };
  pose[LandmarkIndex.RIGHT_ANKLE] = { x: rightAnkleX, y: rightAnkleY, z: 0.02, visibility: 0.95 };
  pose[LandmarkIndex.RIGHT_HEEL] = { x: rightHeelX, y: groundY, z: 0.02, visibility: 0.9 };
  pose[LandmarkIndex.RIGHT_FOOT_INDEX] = { x: rightHeelX + 0.02, y: groundY + L.foot, z: 0.02, visibility: 0.9 };

  // Torso leans forward
  const torsoLean = 0.15;
  const shoulderY = leftHipY - L.torso * 0.6;

  // Compute shoulder deltas from base pose
  const baseLeftShoulder = basePose[LandmarkIndex.LEFT_SHOULDER];
  const baseRightShoulder = basePose[LandmarkIndex.RIGHT_SHOULDER];
  const leftShoulderDelta = {
    x: (centerX - shoulderOffset + torsoLean) - baseLeftShoulder.x,
    y: shoulderY - baseLeftShoulder.y,
    z: 0, // z unchanged
  };
  const rightShoulderDelta = {
    x: (centerX + shoulderOffset - torsoLean) - baseRightShoulder.x,
    y: shoulderY - baseRightShoulder.y,
    z: 0,
  };

  pose[LandmarkIndex.LEFT_SHOULDER] = {
    x: centerX - shoulderOffset + torsoLean, y: shoulderY, z: -0.05, visibility: 0.95
  };
  pose[LandmarkIndex.RIGHT_SHOULDER] = {
    x: centerX + shoulderOffset - torsoLean, y: shoulderY, z: 0.05, visibility: 0.95
  };

  // Arms move WITH shoulders (same delta) to maintain relative pose
  // In a real squat, arms stay in front or at sides, moving with torso
  ['LEFT', 'RIGHT'].forEach((side) => {
    const isLeft = side === 'LEFT';
    const delta = isLeft ? leftShoulderDelta : rightShoulderDelta;
    const elbowIdx = LandmarkIndex[`${side}_ELBOW` as keyof typeof LandmarkIndex];
    const wristIdx = LandmarkIndex[`${side}_WRIST` as keyof typeof LandmarkIndex];
    const baseElbow = basePose[elbowIdx];
    const baseWrist = basePose[wristIdx];
    pose[elbowIdx] = {
      x: baseElbow.x + delta.x,
      y: baseElbow.y + delta.y,
      z: baseElbow.z + delta.z,
      visibility: 0.95
    };
    pose[wristIdx] = {
      x: baseWrist.x + delta.x,
      y: baseWrist.y + delta.y,
      z: baseWrist.z + delta.z,
      visibility: 0.95
    };
  });

  return pose;
}

/**
 * Create target pose for overhead press (progress = 1, fully pressed)
 * Base pose has Left Elbow ~178° (arm down), target should have ~175° (arm up)
 */
function createOverheadPressTargetPose(basePose: Landmark[], side: 'left' | 'right' = 'left'): Landmark[] {
  const pose = basePose.map(p => ({ ...p }));

  const shoulderIdx = side === 'left' ? LandmarkIndex.LEFT_SHOULDER : LandmarkIndex.RIGHT_SHOULDER;
  const elbowIdx = side === 'left' ? LandmarkIndex.LEFT_ELBOW : LandmarkIndex.RIGHT_ELBOW;
  const wristIdx = side === 'left' ? LandmarkIndex.LEFT_WRIST : LandmarkIndex.RIGHT_WRIST;

  const shoulder = pose[shoulderIdx];
  const L = { upperArm: 0.18, lowerArm: 0.16 };

  // Shoulder elevates slightly
  const pressedShoulder = {
    ...shoulder,
    y: shoulder.y - 0.05,
    visibility: 0.95,
  };
  pose[shoulderIdx] = pressedShoulder;

  // Arm fully extended overhead
  pose[elbowIdx] = {
    x: pressedShoulder.x,
    y: pressedShoulder.y - L.upperArm * 0.95,
    z: pressedShoulder.z,
    visibility: 0.95,
  };

  pose[wristIdx] = {
    x: pressedShoulder.x,
    y: pressedShoulder.y - L.upperArm * 0.95 - L.lowerArm * 0.95,
    z: pressedShoulder.z,
    visibility: 0.95,
  };

  return pose;
}

/**
 * Create rack pose for overhead press (progress = 0)
 * Should have Left Elbow ~80°
 */
function createOverheadPressRackPose(basePose: Landmark[], side: 'left' | 'right' = 'left'): Landmark[] {
  const pose = basePose.map(p => ({ ...p }));

  const shoulderIdx = side === 'left' ? LandmarkIndex.LEFT_SHOULDER : LandmarkIndex.RIGHT_SHOULDER;
  const elbowIdx = side === 'left' ? LandmarkIndex.LEFT_ELBOW : LandmarkIndex.RIGHT_ELBOW;
  const wristIdx = side === 'left' ? LandmarkIndex.LEFT_WRIST : LandmarkIndex.RIGHT_WRIST;

  const shoulder = pose[shoulderIdx];
  const sideSign = side === 'left' ? -1 : 1;

  // Rack position: elbow bent ~80°, wrist at shoulder height, arm in front
  // These positions empirically produce ~80° elbow angle
  pose[elbowIdx] = {
    x: shoulder.x + sideSign * 0.05,
    y: shoulder.y - 0.08,
    z: shoulder.z + sideSign * 0.15,
    visibility: 0.95,
  };

  pose[wristIdx] = {
    x: shoulder.x + sideSign * 0.08,
    y: shoulder.y + 0.02,
    z: shoulder.z + sideSign * 0.18,
    visibility: 0.95,
  };

  return pose;
}

/**
 * Add small random noise to landmarks
 */
function addNoise(pose: Landmark[], noise: number): Landmark[] {
  return pose.map(lm => ({
    ...lm,
    x: lm.x + (Math.random() - 0.5) * noise * 0.02,
    y: lm.y + (Math.random() - 0.5) * noise * 0.02,
    z: lm.z + (Math.random() - 0.5) * noise * 0.02,
  }));
}

// ============================================================================
// Public API
// ============================================================================

export function generateLandmarks(
  exercise: 'bicep-curl' | 'squat' | 'overhead-press',
  progress: number, // 0 to 1
  options: {
    side?: 'left' | 'right';
    noise?: number;
    confidence?: number;
  } = {}
): Landmark[] {
  const { side = 'left', noise = 0, confidence = 0.95 } = options;

  const basePose = createBasePose();
  let pose: Landmark[];

  switch (exercise) {
    case 'bicep-curl': {
      const targetPose = createBicepCurlTargetPose(basePose, side);
      pose = interpolatePose(basePose, targetPose, progress);
      break;
    }
    case 'squat': {
      const targetPose = createSquatTargetPose(basePose);
      pose = interpolatePose(basePose, targetPose, progress);
      break;
    }
    case 'overhead-press': {
      const rackPose = createOverheadPressRackPose(basePose, side);
      const targetPose = createOverheadPressTargetPose(basePose, side);
      // Interpolate between rack and target
      pose = interpolatePose(rackPose, targetPose, progress);
      break;
    }
  }

  if (noise > 0) {
    pose = addNoise(pose, noise);
  }

  if (confidence !== 0.95) {
    pose = pose.map(lm => ({ ...lm, visibility: confidence }));
  }

  return pose;
}

export interface ExerciseSequence {
  frames: Landmark[][];
  timestamps: number[];
  expectedReps: number;
  exerciseName: string;
}

/**
 * Generate a full exercise sequence with multiple reps
 */
export function generateExerciseSequence(
  exercise: 'bicep-curl' | 'squat' | 'overhead-press',
  numReps: number = 3,
  options: {
    side?: 'left' | 'right';
    fps?: number;
    noise?: number;
  } = {}
): ExerciseSequence {
  const { side = 'left', fps = 10, noise = 0.03 } = options;
  const frames: Landmark[][] = [];
  const timestamps: number[] = [];

  let t = 0;
  const frameInterval = 1000 / fps;

  // Each rep cycle: standing -> descend -> bottom -> ascend -> standing
  const phases = [
    { name: 'standing', start: 0, end: 0 },
    { name: 'descending', start: 0, end: 1 },
    { name: 'bottom', start: 1, end: 1 },
    { name: 'ascending', start: 1, end: 0 },
    { name: 'standing', start: 0, end: 0 },
  ];

  for (let rep = 0; rep < numReps; rep++) {
    for (const phase of phases) {
      const framesInPhase = 8 + Math.floor(Math.random() * 4); // 8-11 frames per phase

      for (let f = 0; f < framesInPhase; f++) {
        const phaseProgress = phase.start + (phase.end - phase.start) * (f / Math.max(1, framesInPhase - 1));
        const landmarks = generateLandmarks(exercise, phaseProgress, { side, noise });
        frames.push(landmarks);
        timestamps.push(t);
        t += frameInterval;
      }
    }

    // Brief pause between reps
    t += frameInterval * 4;
  }

  return {
    frames,
    timestamps,
    expectedReps: numReps,
    exerciseName: exercise,
  };
}

/**
 * Generate a "wrong exercise" sequence
 */
export function generateWrongExerciseSequence(
  selectedExercise: 'bicep-curl' | 'squat' | 'overhead-press',
  actualExercise: 'bicep-curl' | 'squat' | 'overhead-press',
  numReps: number = 3
): ExerciseSequence {
  return generateExerciseSequence(actualExercise, numReps);
}

/**
 * Generate "no person" sequence
 */
export function generateNoPersonSequence(numFrames: number = 30): Landmark[][] {
  const emptyLandmarks: Landmark[] = new Array(33).fill(null).map(() => ({
    x: 0.5, y: 0.5, z: 0, visibility: 0,
  }));
  return new Array(numFrames).fill(emptyLandmarks);
}

/**
 * Generate "standing still" sequence
 */
export function generateStandingStillSequence(
  numFrames: number = 30,
  noise: number = 0.02
): Landmark[][] {
  const frames: Landmark[][] = [];
  const basePose = createBasePose();
  for (let i = 0; i < numFrames; i++) {
    frames.push(addNoise(basePose, noise));
  }
  return frames;
}