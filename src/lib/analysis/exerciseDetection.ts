import type { ExerciseConfig } from '@/types/exercise';
import type { JointAngle } from '@/types/pose';
import { MIN_VISIBILITY_FOR_REP_COUNTING } from '@/data/constants';

/**
 * Exercise Detection Utilities
 *
 * Pure functions for detecting exercise mismatches and extracting primary angles.
 * Separated from the hook for testability.
 */

// ============================================================================
// Configuration Constants
// ============================================================================

// Detection tuning
export const HISTORY_FRAMES = 30; // ~3s at 10Hz
export const MIN_FRAMES_FOR_DETECTION = 15;
export const MISMATCH_FRAMES_TO_TRIGGER = 5;
export const CLEAR_FRAMES_TO_RESET = 8;
export const WARNING_REPEAT_MS = 3000;
export const LOWER_BODY_MOVING = 35;
export const UPPER_BODY_MOVING = 25;
export const LOWER_BODY_STILL_THRESHOLD = 15;

// Person detection tuning
export const NO_PERSON_FRAMES_TO_TRIGGER = 10;
export const NO_PERSON_CLEAR_FRAMES = 5;

// Primary joint minimum variance for active exercise detection
export const PRIMARY_JOINT_MIN_VARIANCE = 15;

// ============================================================================
// Type Definitions
// ============================================================================

export type JointGroupHistory = {
  shoulders: number[];
  elbows: number[];
  wrists: number[];
  hips: number[];
  knees: number[];
  ankles: number[];
  spine: number[];
};

export type MovementType = 'upper-isolation' | 'upper-compound' | 'lower-body' | 'full-body' | 'unknown';

export function createJointGroupHistory(): JointGroupHistory {
  return {
    shoulders: [],
    elbows: [],
    wrists: [],
    hips: [],
    knees: [],
    ankles: [],
    spine: [],
  };
}

// ============================================================================
// Joint Name Mapping
// ============================================================================

const VERTEX_TO_JOINT_NAME: Record<number, string> = {
  25: 'Left Knee', 26: 'Right Knee',
  23: 'Left Hip', 24: 'Right Hip',
  13: 'Left Elbow', 14: 'Right Elbow',
  11: 'Left Shoulder', 12: 'Right Shoulder',
  27: 'Left Ankle', 28: 'Right Ankle',
};

const VERTEX_TO_JOINT_BASE: Record<number, string> = {
  25: 'Knee', 26: 'Knee',
  23: 'Hip', 24: 'Hip',
  13: 'Elbow', 14: 'Elbow',
  11: 'Shoulder', 12: 'Shoulder',
  27: 'Ankle', 28: 'Ankle',
};

// ============================================================================
// Primary Angle Extraction
// ============================================================================

/** Extract the primary joint angle from the angles array based on exercise config */
export function getPrimaryAngle(angles: JointAngle[], exercise: ExerciseConfig): number | null {
  const jointName = VERTEX_TO_JOINT_NAME[exercise.primaryJoint.vertex];
  if (!jointName) return null;

  // For unilateral exercises (single-arm/leg), check both sides and use the more visible/active one
  const isUnilateral = ['Left Elbow', 'Right Elbow', 'Left Shoulder', 'Right Shoulder',
                        'Left Knee', 'Right Knee', 'Left Hip', 'Right Hip',
                        'Left Ankle', 'Right Ankle'].includes(jointName);

  const side = jointName.startsWith('Left ') ? 'Left' : 'Right';
  const otherSide = side === 'Left' ? 'Right' : 'Left';
  const jointBase = jointName.replace(`${side} `, '');
  const otherJointName = `${otherSide} ${jointBase}`;

  const primaryAngleObj = angles.find((a) => a.name === jointName);
  const otherAngleObj = angles.find((a) => a.name === otherJointName);

  // If both sides detected, use the one with higher confidence for unilateral exercises
  if (isUnilateral && primaryAngleObj && otherAngleObj) {
    const usePrimary = primaryAngleObj.confidence >= otherAngleObj.confidence;
    const chosen = usePrimary ? primaryAngleObj : otherAngleObj;

    if (chosen.confidence < MIN_VISIBILITY_FOR_REP_COUNTING) {
      return null;
    }
    return chosen.angle;
  }

  // Single side detected or bilateral exercise
  const angleObj = primaryAngleObj ?? otherAngleObj;
  if (!angleObj) return null;

  // Check confidence for reliable rep counting
  if (angleObj.confidence < MIN_VISIBILITY_FOR_REP_COUNTING) {
    return null;
  }

  return angleObj.angle;
}

/** Map exercise primary joint config to a joint name for display */
export function getPrimaryJointName(exercise: ExerciseConfig): string {
  return VERTEX_TO_JOINT_BASE[exercise.primaryJoint.vertex] ?? 'Joint';
}

// ============================================================================
// Exercise Classification
// ============================================================================

/** Classify exercise into a movement type for pattern matching */
export function getExerciseMovementType(exercise: ExerciseConfig): MovementType {
  const primaryJoint = getPrimaryJointName(exercise).toLowerCase();
  const category = exercise.category;

  // Physio/rehab and yoga are too varied to police
  if (category === 'physio-rehab' || category === 'yoga-mobility') {
    return 'full-body';
  }

  // Lower body exercises
  if (
    category === 'lower-body-strength' ||
    primaryJoint.includes('knee') ||
    primaryJoint.includes('hip') ||
    primaryJoint.includes('ankle')
  ) {
    return 'lower-body';
  }

  // Upper body: decided by primary joint, not category
  if (
    primaryJoint.includes('elbow') ||
    primaryJoint.includes('wrist') ||
    primaryJoint.includes('shoulder')
  ) {
    const goldenKeys = Object.keys(exercise.goldenRanges).map((k) => k.toLowerCase());
    const hasShoulderRange = goldenKeys.some((k) => k.includes('shoulder'));
    const hasMultipleJoints = goldenKeys.length > 2;
    if (primaryJoint.includes('shoulder') || hasShoulderRange || hasMultipleJoints) {
      return 'upper-compound';
    }
    return 'upper-isolation';
  }

  return 'unknown';
}

// ============================================================================
// Exercise Mismatch Detection
// ============================================================================

/**
 * Compare observed joint-group movement against what the selected exercise expects.
 * Returns a user-facing reason if there is a clear mismatch, otherwise null.
 */
export function detectExerciseMismatch(
  groupVariance: Record<string, number>,
  exercise: ExerciseConfig,
): string | null {
  const expected = getExerciseMovementType(exercise);
  if (expected === 'unknown' || expected === 'full-body') return null;

  const g = (k: string) => groupVariance[k] || 0;
  const lower = Math.max(g('hips'), g('knees'), g('ankles'));
  const upper = Math.max(g('shoulders'), g('elbows'), g('wrists'));

  // Get primary joint name for specific checking
  const primaryJointName = getPrimaryJointName(exercise).toLowerCase();
  const primaryVariance = primaryJointName.includes('elbow') ? g('elbows')
    : primaryJointName.includes('shoulder') ? g('shoulders')
    : primaryJointName.includes('wrist') ? g('wrists')
    : primaryJointName.includes('knee') ? g('knees')
    : primaryJointName.includes('hip') ? g('hips')
    : primaryJointName.includes('ankle') ? g('ankles')
    : 0;

  // For upper-body isolation exercises (like bicep curl), check that the primary joint IS moving
  // If primary joint variance is too low, the person might not be doing the exercise at all

  // Upper-body exercise but legs are clearly moving (e.g. curl -> squat)
  if (
    (expected === 'upper-isolation' || expected === 'upper-compound') &&
    lower > LOWER_BODY_MOVING &&
    lower > upper
  ) {
    return `You're doing a leg exercise, not ${exercise.name}. Keep your legs still.`;
  }

  // Lower-body exercise but arms are moving more than legs
  if (expected === 'lower-body' && upper > UPPER_BODY_MOVING && upper > lower) {
    return `You're doing an arm exercise, not ${exercise.name}. Use your legs.`;
  }

  // For isolation exercises, verify the primary joint is actually moving
  // This helps detect when person is just standing still vs doing the exercise
  if (
    expected === 'upper-isolation' &&
    primaryVariance > 0 &&
    primaryVariance < PRIMARY_JOINT_MIN_VARIANCE &&
    upper < PRIMARY_JOINT_MIN_VARIANCE
  ) {
    // Primary joint not moving enough - but this is not a "wrong exercise", just "no exercise"
    // Return null so it doesn't trigger wrong exercise warning
    return null;
  }

  // Upper-body isolation vs compound confusion (e.g. bicep curl vs overhead press)
  // Isolation: mainly primary joint moves. Compound: primary + shoulders move.
  if (expected === 'upper-isolation' && primaryJointName.includes('elbow')) {
    const shoulderVar = g('shoulders');
    const elbowVar = g('elbows');
    // If shoulders moving almost as much as elbows, it's likely a compound movement
    if (shoulderVar > elbowVar * 0.6 && shoulderVar > UPPER_BODY_MOVING) {
      return `You're doing a shoulder exercise, not ${exercise.name}. Keep shoulders stable.`;
    }
  }

  // Upper-body compound vs isolation confusion (e.g. overhead press vs bicep curl)
  if (expected === 'upper-compound' && primaryJointName.includes('elbow')) {
    const shoulderVar = g('shoulders');
    const elbowVar = g('elbows');
    // If shoulders barely moving but elbows are, it's likely an isolation movement
    if (elbowVar > shoulderVar * 2 && elbowVar > UPPER_BODY_MOVING && shoulderVar < UPPER_BODY_MOVING * 0.5) {
      return `You're doing an arm isolation exercise, not ${exercise.name}. Engage your shoulders.`;
    }
  }

  return null;
}