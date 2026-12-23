import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  detectExerciseMismatch,
  getExerciseMovementType,
  getPrimaryJointName,
  getPrimaryAngle,
} from '@/lib/analysis/exerciseDetection';
import type { ExerciseConfig } from '@/types/exercise';
import type { JointAngle } from '@/types/pose';
import { LandmarkIndex } from '@/types/pose';

// ============================================================================
// Test Exercise Configs
// ============================================================================

const bicepCurlConfig: ExerciseConfig = {
  id: 'bicep-curl',
  name: 'Bicep Curl',
  description: 'Test',
  category: 'upper-body-strength',
  model: 'lite',
  equipment: ['dumbbells'],
  primaryJoint: {
    vertex: LandmarkIndex.LEFT_ELBOW,
    proximal: LandmarkIndex.LEFT_SHOULDER,
    distal: LandmarkIndex.LEFT_WRIST,
  },
  goldenRanges: {
    'Left Elbow': { bottom: { min: 30, max: 80 }, top: { min: 140, max: 180 } },
    'Right Elbow': { bottom: { min: 30, max: 80 }, top: { min: 140, max: 180 } },
  },
  coachingCues: {},
  standingAngle: { min: 140, max: 180 },
  bottomAngle: { min: 30, max: 80 },
  targetReps: 12,
  targetSets: 3,
  restSeconds: 60,
  minRepDuration: 800,
};

const squatConfig: ExerciseConfig = {
  id: 'squat',
  name: 'Squat',
  description: 'Test',
  category: 'lower-body-strength',
  model: 'lite',
  equipment: ['none'],
  primaryJoint: {
    vertex: LandmarkIndex.LEFT_KNEE,
    proximal: LandmarkIndex.LEFT_HIP,
    distal: LandmarkIndex.LEFT_ANKLE,
  },
  goldenRanges: {
    'Left Knee': { bottom: { min: 60, max: 100 }, top: { min: 160, max: 180 } },
    'Right Knee': { bottom: { min: 60, max: 100 }, top: { min: 160, max: 180 } },
  },
  coachingCues: {},
  standingAngle: { min: 160, max: 180 },
  bottomAngle: { min: 60, max: 100 },
  targetReps: 12,
  targetSets: 3,
  restSeconds: 60,
  minRepDuration: 1200,
};

const overheadPressConfig: ExerciseConfig = {
  id: 'overhead-press',
  name: 'Overhead Press',
  description: 'Test',
  category: 'upper-body-strength',
  model: 'lite',
  equipment: ['dumbbells'],
  primaryJoint: {
    vertex: LandmarkIndex.LEFT_ELBOW,
    proximal: LandmarkIndex.LEFT_SHOULDER,
    distal: LandmarkIndex.LEFT_WRIST,
  },
  goldenRanges: {
    'Left Elbow': { bottom: { min: 155, max: 180 }, top: { min: 60, max: 100 } },
    'Right Elbow': { bottom: { min: 155, max: 180 }, top: { min: 60, max: 100 } },
    'Left Shoulder': { bottom: { min: 155, max: 180 }, top: { min: 60, max: 100 } },
    'Right Shoulder': { bottom: { min: 155, max: 180 }, top: { min: 60, max: 100 } },
  },
  coachingCues: {},
  standingAngle: { min: 60, max: 100 },
  bottomAngle: { min: 155, max: 180 },
  angleDirection: 'increasing',
  targetReps: 12,
  targetSets: 3,
  restSeconds: 60,
  minRepDuration: 1200,
};

// ============================================================================
// Helper: Create JointAngle objects
// ============================================================================

function createJointAngle(name: string, angle: number, confidence = 0.9, side: 'left' | 'right' | 'center' = 'left'): JointAngle {
  return { name, angle, confidence, side };
}

// ============================================================================
// Tests for getExerciseMovementType
// ============================================================================

describe('getExerciseMovementType', () => {
  it('classifies bicep curl as upper-isolation', () => {
    expect(getExerciseMovementType(bicepCurlConfig)).toBe('upper-isolation');
  });

  it('classifies squat as lower-body', () => {
    expect(getExerciseMovementType(squatConfig)).toBe('lower-body');
  });

  it('classifies overhead press as upper-compound (has shoulder ranges)', () => {
    expect(getExerciseMovementType(overheadPressConfig)).toBe('upper-compound');
  });
});

// ============================================================================
// Tests for detectExerciseMismatch
// ============================================================================

describe('detectExerciseMismatch', () => {
  // Thresholds from the implementation
  const LOWER_BODY_MOVING = 35;
  const UPPER_BODY_MOVING = 25;
  const LOWER_BODY_STILL_THRESHOLD = 15;

  describe('Upper-body isolation exercises (bicep curl)', () => {
    it('returns null when person is doing correct exercise (elbows moving, legs still)', () => {
      const groupVariance = {
        shoulders: 10,
        elbows: 50,  // Elbows moving - correct for curl
        wrists: 20,
        hips: 5,
        knees: 5,
        ankles: 5,
        spine: 5,
      };
      expect(detectExerciseMismatch(groupVariance, bicepCurlConfig)).toBeNull();
    });

    it('detects leg exercise when legs move more than arms during curl', () => {
      const groupVariance = {
        shoulders: 10,
        elbows: 20,
        wrists: 10,
        hips: 40,  // Legs moving MORE than arms
        knees: 45,
        ankles: 30,
        spine: 10,
      };
      const result = detectExerciseMismatch(groupVariance, bicepCurlConfig);
      expect(result).toContain('leg exercise');
      expect(result).toContain('Bicep Curl');
    });

    it('does NOT flag mismatch when legs move slightly but arms move more', () => {
      const groupVariance = {
        shoulders: 10,
        elbows: 50,  // Arms moving more
        wrists: 20,
        hips: 30,  // Legs moving but less than arms
        knees: 25,
        ankles: 20,
        spine: 10,
      };
      expect(detectExerciseMismatch(groupVariance, bicepCurlConfig)).toBeNull();
    });

    it('does NOT flag mismatch when person is standing still (low variance everywhere)', () => {
      const groupVariance = {
        shoulders: 5,
        elbows: 8,   // Very little movement
        wrists: 5,
        hips: 3,
        knees: 3,
        ankles: 3,
        spine: 3,
      };
      // Should return null - not a wrong exercise, just no exercise
      expect(detectExerciseMismatch(groupVariance, bicepCurlConfig)).toBeNull();
    });
  });

  describe('Lower-body exercises (squat)', () => {
    it('returns null when person is doing correct squat (legs moving, arms still)', () => {
      const groupVariance = {
        shoulders: 5,
        elbows: 5,
        wrists: 5,
        hips: 40,
        knees: 50,
        ankles: 30,
        spine: 15,
      };
      expect(detectExerciseMismatch(groupVariance, squatConfig)).toBeNull();
    });

    it('detects arm exercise when arms move but legs are still during squat', () => {
      const groupVariance = {
        shoulders: 30,
        elbows: 40,  // Arms moving
        wrists: 25,
        hips: 10,    // Legs barely moving (below threshold)
        knees: 8,
        ankles: 5,
        spine: 10,
      };
      const result = detectExerciseMismatch(groupVariance, squatConfig);
      expect(result).toContain('arm exercise');
      expect(result).toContain('Squat');
    });

    it('flags mismatch when arms move more than legs during squat', () => {
      const groupVariance = {
        shoulders: 30,
        elbows: 40,
        wrists: 25,
        hips: 20,  // Legs moving some but less than arms
        knees: 18,
        ankles: 15,
        spine: 10,
      };
      // Arms moving more than legs during a squat - should flag
      expect(detectExerciseMismatch(groupVariance, squatConfig)).not.toBeNull();
    });
  });

  describe('Edge cases', () => {
    it('returns null for unknown movement type', () => {
      const unknownConfig: ExerciseConfig = {
        ...bicepCurlConfig,
        id: 'unknown',
        name: 'Unknown',
        primaryJoint: { vertex: 999, proximal: 999, distal: 999 },
      };
      expect(detectExerciseMismatch({}, unknownConfig)).toBeNull();
    });

    it('returns null for full-body exercises (yoga, physio)', () => {
      const yogaConfig: ExerciseConfig = {
        ...bicepCurlConfig,
        id: 'tree-pose',
        name: 'Tree Pose',
        category: 'yoga-mobility',
      };
      expect(detectExerciseMismatch({ hips: 50, elbows: 50 }, yogaConfig)).toBeNull();
    });
  });
});

// ============================================================================
// Tests for getPrimaryAngle (unilateral exercise handling)
// ============================================================================

describe('getPrimaryAngle', () => {
  it('returns left elbow angle when only left is detected for bicep curl', () => {
    const angles: JointAngle[] = [
      createJointAngle('Left Elbow', 45, 0.9),
    ];
    const result = getPrimaryAngle(angles, bicepCurlConfig);
    expect(result).toBe(45);
  });

  it('returns right elbow angle when only right is detected for bicep curl', () => {
    const angles: JointAngle[] = [
      createJointAngle('Right Elbow', 50, 0.9),
    ];
    const result = getPrimaryAngle(angles, bicepCurlConfig);
    expect(result).toBe(50);
  });

  it('chooses higher confidence arm when both detected for bicep curl', () => {
    const angles: JointAngle[] = [
      createJointAngle('Left Elbow', 45, 0.6),   // Lower confidence
      createJointAngle('Right Elbow', 50, 0.9),  // Higher confidence
    ];
    const result = getPrimaryAngle(angles, bicepCurlConfig);
    expect(result).toBe(50);
  });

  it('returns null when confidence below threshold', () => {
    const angles: JointAngle[] = [
      createJointAngle('Left Elbow', 45, 0.5),  // Below 0.6 threshold
    ];
    const result = getPrimaryAngle(angles, bicepCurlConfig);
    expect(result).toBeNull();
  });

  it('works for bilateral exercises (squat - left knee)', () => {
    const angles: JointAngle[] = [
      createJointAngle('Left Knee', 85, 0.9),
      createJointAngle('Right Knee', 80, 0.8),
    ];
    const result = getPrimaryAngle(angles, squatConfig);
    // Squat uses LEFT_KNEE as primary
    expect(result).toBe(85);
  });

  it('returns null when primary joint not in angles array', () => {
    const angles: JointAngle[] = [
      createJointAngle('Left Shoulder', 90, 0.9),
    ];
    const result = getPrimaryAngle(angles, bicepCurlConfig);
    expect(result).toBeNull();
  });
});

// ============================================================================
// Tests for getPrimaryJointName
// ============================================================================

describe('getPrimaryJointName', () => {
  it('returns Elbow for bicep curl', () => {
    expect(getPrimaryJointName(bicepCurlConfig)).toBe('Elbow');
  });

  it('returns Knee for squat', () => {
    expect(getPrimaryJointName(squatConfig)).toBe('Knee');
  });

  it('returns Elbow for overhead press', () => {
    expect(getPrimaryJointName(overheadPressConfig)).toBe('Elbow');
  });
});