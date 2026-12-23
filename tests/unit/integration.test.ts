import { describe, it, expect, beforeEach, vi } from 'vitest';
import { computeJointAngles } from '@/lib/analysis/jointAngleEngine';
import { JOINT_PAIRS } from '@/data/constants';
import { getPrimaryAngle, detectExerciseMismatch, getExerciseMovementType } from '@/lib/analysis/exerciseDetection';
import {
  createAdaptiveRepCounter,
  processAdaptiveAngle,
  resetAdaptiveCounter,
} from '@/lib/analysis/adaptiveRepCounter';
import type { ExerciseConfig, JointAngle } from '@/types/exercise';
import type { Landmark } from '@/types/pose';
import { LandmarkIndex } from '@/types/pose';
import {
  generateExerciseSequence,
  generateWrongExerciseSequence,
  generateNoPersonSequence,
  generateStandingStillSequence,
  generateLandmarks,
} from './syntheticLandmarks';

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
// Helper: Convert landmarks to joint angles
// ============================================================================

function landmarksToAngles(landmarks: Landmark[]): JointAngle[] {
  return computeJointAngles(landmarks, JOINT_PAIRS);
}

// ============================================================================
// Integration Tests
// ============================================================================

describe('Full Exercise Detection Pipeline', () => {
  describe('Bicep Curl Detection', () => {
    it('detects correct number of reps from synthetic sequence', () => {
      const sequence = generateExerciseSequence('bicep-curl', 3, { fps: 10, noise: 0.02 });

      // Pre-calibrate adaptive counter
      const state = createAdaptiveRepCounter(bicepCurlConfig);
      state.isCalibrated = true;
      state.standingAngleRange = { min: 155, max: 175 };
      state.bottomAngleRange = { min: 30, max: 80 };

      let repCount = 0;

      for (let i = 0; i < sequence.frames.length; i++) {
        const angles = landmarksToAngles(sequence.frames[i]);
        const primaryAngle = getPrimaryAngle(angles, bicepCurlConfig);

        if (primaryAngle !== null) {
          const event = processAdaptiveAngle(state, primaryAngle, bicepCurlConfig, sequence.timestamps[i]);
          if (event) {
            repCount++;
            expect(event.repNumber).toBe(repCount);
          }
        }
      }

      // Should detect close to expected reps (allow ±1 for edge cases)
      expect(repCount).toBeGreaterThanOrEqual(2);
      expect(repCount).toBeLessThanOrEqual(4);
    });

    it('extracts correct primary angle (elbow) from landmarks', () => {
      const landmarks = generateLandmarks('bicep-curl', 0.5, { side: 'left', confidence: 0.9 });
      const angles = landmarksToAngles(landmarks);

      // Should find Left Elbow angle
      const leftElbow = angles.find(a => a.name === 'Left Elbow');
      expect(leftElbow).toBeDefined();
      expect(leftElbow!.angle).toBeGreaterThan(30);
      expect(leftElbow!.angle).toBeLessThan(180);
    });

    it('handles right-arm bicep curl', () => {
      const landmarks = generateLandmarks('bicep-curl', 0.5, { side: 'right', confidence: 0.9 });
      const angles = landmarksToAngles(landmarks);

      const primaryAngle = getPrimaryAngle(angles, bicepCurlConfig);
      expect(primaryAngle).not.toBeNull();
      expect(primaryAngle).toBeGreaterThan(30);
      expect(primaryAngle).toBeLessThan(180);
    });
  });

  describe('Squat Detection', () => {
    it('detects correct number of reps from synthetic sequence', () => {
      const sequence = generateExerciseSequence('squat', 3, { fps: 10, noise: 0.02 });

      const state = createAdaptiveRepCounter(squatConfig);
      state.isCalibrated = true;
      state.standingAngleRange = { min: 165, max: 178 };
      state.bottomAngleRange = { min: 60, max: 100 };

      let repCount = 0;

      for (let i = 0; i < sequence.frames.length; i++) {
        const angles = landmarksToAngles(sequence.frames[i]);
        const primaryAngle = getPrimaryAngle(angles, squatConfig);

        if (primaryAngle !== null) {
          const event = processAdaptiveAngle(state, primaryAngle, squatConfig, sequence.timestamps[i]);
          if (event) {
            repCount++;
          }
        }
      }

      expect(repCount).toBeGreaterThanOrEqual(2);
      expect(repCount).toBeLessThanOrEqual(4);
    });
  });

  describe('Overhead Press Detection', () => {
    it('detects correct number of reps for increasing-angle exercise', () => {
      const sequence = generateExerciseSequence('overhead-press', 3, { fps: 10, noise: 0.02 });

      const state = createAdaptiveRepCounter(overheadPressConfig);
      state.isCalibrated = true;
      state.standingAngleRange = { min: 70, max: 95 };
      state.bottomAngleRange = { min: 155, max: 180 };

      let repCount = 0;

      for (let i = 0; i < sequence.frames.length; i++) {
        const angles = landmarksToAngles(sequence.frames[i]);
        const primaryAngle = getPrimaryAngle(angles, overheadPressConfig);

        if (primaryAngle !== null) {
          const event = processAdaptiveAngle(state, primaryAngle, overheadPressConfig, sequence.timestamps[i]);
          if (event) {
            repCount++;
          }
        }
      }

      expect(repCount).toBeGreaterThanOrEqual(2);
      expect(repCount).toBeLessThanOrEqual(4);
    });
  });

  describe('Wrong Exercise Detection', () => {
    it('flags squat when bicep curl is selected', () => {
      // Generate squat sequence but analyze as bicep curl
      const sequence = generateWrongExerciseSequence('bicep-curl', 'squat', 2);

      // Simulate joint group history building
      const groups = {
        shoulders: [] as number[],
        elbows: [] as number[],
        wrists: [] as number[],
        hips: [] as number[],
        knees: [] as number[],
        ankles: [] as number[],
        spine: [] as number[],
      };

      for (const frame of sequence.frames) {
        const angles = landmarksToAngles(frame);
        angles.forEach(a => {
          const name = a.name.toLowerCase();
          if (name.includes('shoulder')) groups.shoulders.push(a.angle);
          else if (name.includes('elbow')) groups.elbows.push(a.angle);
          else if (name.includes('wrist')) groups.wrists.push(a.angle);
          else if (name.includes('hip')) groups.hips.push(a.angle);
          else if (name.includes('knee')) groups.knees.push(a.angle);
          else if (name.includes('ankle')) groups.ankles.push(a.angle);
          else if (name.includes('spine')) groups.spine.push(a.angle);
        });
      }

      // Calculate variance
      const groupVariance: Record<string, number> = {};
      (Object.keys(groups) as Array<keyof typeof groups>).forEach((group) => {
        const h = groups[group];
        if (h.length >= 10) groupVariance[group] = Math.max(...h) - Math.min(...h);
      });

      // Should detect mismatch - legs moving more than arms during "curl"
      const reason = detectExerciseMismatch(groupVariance, bicepCurlConfig);
      expect(reason).not.toBeNull();
      expect(reason).toContain('leg exercise');
    });

    it('flags bicep curl when squat is selected', () => {
      const sequence = generateWrongExerciseSequence('squat', 'bicep-curl', 2);

      const groups = {
        shoulders: [] as number[],
        elbows: [] as number[],
        wrists: [] as number[],
        hips: [] as number[],
        knees: [] as number[],
        ankles: [] as number[],
        spine: [] as number[],
      };

      for (const frame of sequence.frames) {
        const angles = landmarksToAngles(frame);
        angles.forEach(a => {
          const name = a.name.toLowerCase();
          if (name.includes('shoulder')) groups.shoulders.push(a.angle);
          else if (name.includes('elbow')) groups.elbows.push(a.angle);
          else if (name.includes('wrist')) groups.wrists.push(a.angle);
          else if (name.includes('hip')) groups.hips.push(a.angle);
          else if (name.includes('knee')) groups.knees.push(a.angle);
          else if (name.includes('ankle')) groups.ankles.push(a.angle);
          else if (name.includes('spine')) groups.spine.push(a.angle);
        });
      }

      const groupVariance: Record<string, number> = {};
      (Object.keys(groups) as Array<keyof typeof groups>).forEach((group) => {
        const h = groups[group];
        if (h.length >= 10) groupVariance[group] = Math.max(...h) - Math.min(...h);
      });

      // Should detect mismatch - arms moving more than legs during "squat"
      const reason = detectExerciseMismatch(groupVariance, squatConfig);
      expect(reason).not.toBeNull();
      expect(reason).toContain('arm exercise');
    });

    it('does NOT flag mismatch when person is standing still', () => {
      const sequence = generateStandingStillSequence(30);

      const groups = {
        shoulders: [] as number[],
        elbows: [] as number[],
        wrists: [] as number[],
        hips: [] as number[],
        knees: [] as number[],
        ankles: [] as number[],
        spine: [] as number[],
      };

      for (const frame of sequence) {
        const angles = landmarksToAngles(frame);
        angles.forEach(a => {
          const name = a.name.toLowerCase();
          if (name.includes('shoulder')) groups.shoulders.push(a.angle);
          else if (name.includes('elbow')) groups.elbows.push(a.angle);
          else if (name.includes('wrist')) groups.wrists.push(a.angle);
          else if (name.includes('hip')) groups.hips.push(a.angle);
          else if (name.includes('knee')) groups.knees.push(a.angle);
          else if (name.includes('ankle')) groups.ankles.push(a.angle);
          else if (name.includes('spine')) groups.spine.push(a.angle);
        });
      }

      const groupVariance: Record<string, number> = {};
      (Object.keys(groups) as Array<keyof typeof groups>).forEach((group) => {
        const h = groups[group];
        if (h.length >= 10) groupVariance[group] = Math.max(...h) - Math.min(...h);
      });

      // Standing still - low variance everywhere, should not flag
      const reason = detectExerciseMismatch(groupVariance, bicepCurlConfig);
      expect(reason).toBeNull();
    });
  });

  describe('No Person Detection', () => {
    it('handles empty landmark frames gracefully', () => {
      const frames = generateNoPersonSequence(20);

      for (const frame of frames) {
        const angles = landmarksToAngles(frame);
        const primaryAngle = getPrimaryAngle(angles, bicepCurlConfig);

        // Should return null for all frames (no valid angles)
        expect(primaryAngle).toBeNull();
      }
    });
  });
});

// ============================================================================
// Accuracy Metrics Test
// ============================================================================

describe('Accuracy Metrics', () => {
  it('measures rep counting accuracy for bicep curl', () => {
    const sequence = generateExerciseSequence('bicep-curl', 5, { fps: 15, noise: 0.03 });

    const state = createAdaptiveRepCounter(bicepCurlConfig);
    state.isCalibrated = true;
    state.standingAngleRange = { min: 155, max: 175 };
    state.bottomAngleRange = { min: 30, max: 80 };

    let detectedReps = 0;
    const repAngles: number[] = [];

    for (let i = 0; i < sequence.frames.length; i++) {
      const angles = landmarksToAngles(sequence.frames[i]);
      const primaryAngle = getPrimaryAngle(angles, bicepCurlConfig);

      if (primaryAngle !== null) {
        const event = processAdaptiveAngle(state, primaryAngle, bicepCurlConfig, sequence.timestamps[i]);
        if (event) {
          detectedReps++;
          repAngles.push(event.bottomAngle);
        }
      }
    }

    const accuracy = detectedReps / sequence.expectedReps;

    console.log(`Bicep Curl Accuracy: ${(accuracy * 100).toFixed(1)}% (${detectedReps}/${sequence.expectedReps} reps)`);
    console.log(`Bottom angles: ${repAngles.map(a => a.toFixed(1)).join(', ')}`);

    // Should achieve > 80% accuracy with synthetic data
    expect(accuracy).toBeGreaterThan(0.8);
  });

  it('measures rep counting accuracy for squat', () => {
    const sequence = generateExerciseSequence('squat', 5, { fps: 15, noise: 0.03 });

    const state = createAdaptiveRepCounter(squatConfig);
    state.isCalibrated = true;
    state.standingAngleRange = { min: 165, max: 178 };
    state.bottomAngleRange = { min: 60, max: 100 };

    let detectedReps = 0;

    for (let i = 0; i < sequence.frames.length; i++) {
      const angles = landmarksToAngles(sequence.frames[i]);
      const primaryAngle = getPrimaryAngle(angles, squatConfig);

      if (primaryAngle !== null) {
        const event = processAdaptiveAngle(state, primaryAngle, squatConfig, sequence.timestamps[i]);
        if (event) detectedReps++;
      }
    }

    const accuracy = detectedReps / sequence.expectedReps;

    console.log(`Squat Accuracy: ${(accuracy * 100).toFixed(1)}% (${detectedReps}/${sequence.expectedReps} reps)`);

    expect(accuracy).toBeGreaterThan(0.8);
  });

  it('measures wrong exercise detection rate', () => {
    let correctDetections = 0;
    const numTrials = 10;

    for (let i = 0; i < numTrials; i++) {
      // Random wrong exercise pairing
      const exercises = ['bicep-curl', 'squat', 'overhead-press'] as const;
      const selected = exercises[Math.floor(Math.random() * exercises.length)];
      let actual = exercises[Math.floor(Math.random() * exercises.length)];

      // Ensure they're different
      while (actual === selected) {
        actual = exercises[Math.floor(Math.random() * exercises.length)];
      }

      const selectedConfig = selected === 'bicep-curl' ? bicepCurlConfig :
        selected === 'squat' ? squatConfig : overheadPressConfig;

      const sequence = generateWrongExerciseSequence(selected, actual, 2);

      const groups = {
        shoulders: [] as number[],
        elbows: [] as number[],
        wrists: [] as number[],
        hips: [] as number[],
        knees: [] as number[],
        ankles: [] as number[],
        spine: [] as number[],
      };

      for (const frame of sequence.frames) {
        const angles = landmarksToAngles(frame);
        angles.forEach(a => {
          const name = a.name.toLowerCase();
          if (name.includes('shoulder')) groups.shoulders.push(a.angle);
          else if (name.includes('elbow')) groups.elbows.push(a.angle);
          else if (name.includes('wrist')) groups.wrists.push(a.angle);
          else if (name.includes('hip')) groups.hips.push(a.angle);
          else if (name.includes('knee')) groups.knees.push(a.angle);
          else if (name.includes('ankle')) groups.ankles.push(a.angle);
          else if (name.includes('spine')) groups.spine.push(a.angle);
        });
      }

      const groupVariance: Record<string, number> = {};
      (Object.keys(groups) as Array<keyof typeof groups>).forEach((group) => {
        const h = groups[group];
        if (h.length >= 10) groupVariance[group] = Math.max(...h) - Math.min(...h);
      });

      const reason = detectExerciseMismatch(groupVariance, selectedConfig);
      if (reason) correctDetections++;
    }

    const detectionRate = correctDetections / numTrials;

    console.log(`Wrong Exercise Detection Rate: ${(detectionRate * 100).toFixed(1)}%`);

    // Should detect >= 70% of wrong exercises
    expect(detectionRate).toBeGreaterThanOrEqual(0.7);
  });
});