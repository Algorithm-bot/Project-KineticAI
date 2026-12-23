import { describe, it, expect } from 'vitest';
import {
  createAdaptiveRepCounter,
  processAdaptiveAngle,
  resetAdaptiveCounter,
  calibrateStandingAngle,
  isSignificantMovement,
} from '@/lib/analysis/adaptiveRepCounter';
import type { ExerciseConfig } from '@/types/exercise';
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
// Tests for Adaptive Rep Counter
// ============================================================================

describe('AdaptiveRepCounter', () => {
  describe('Bicep Curl (decreasing angle)', () => {
    it('calibrates standing angle from initial frames', () => {
      const state = createAdaptiveRepCounter(bicepCurlConfig);

      // Feed ~50 frames of standing angles (around 160-170)
      for (let i = 0; i < 55; i++) {
        calibrateStandingAngle(state, 165 + Math.random() * 5);
      }

      expect(state.isCalibrated).toBe(true);
      expect(state.standingAngleRange.min).toBeGreaterThanOrEqual(140);
      expect(state.standingAngleRange.max).toBeLessThanOrEqual(190);
    });

    it('counts a full bicep curl rep correctly', () => {
      const state = createAdaptiveRepCounter(bicepCurlConfig);

      // Pre-calibrate with standing position
      state.isCalibrated = true;
      state.standingAngleRange = { min: 155, max: 175 };
      state.bottomAngleRange = { min: 30, max: 80 };

      let t = 1000;
      let repEvent = null;

      // Standing position - hold for a bit
      repEvent = processAdaptiveAngle(state, 170, bicepCurlConfig, t);
      expect(state.phase).toBe('standing');
      expect(repEvent).toBeNull();

      // Gradual descending - curl up (angle decreases smoothly)
      // Note: hasLeftStanding triggers at angle < standingAngleRange.min - 10 = 145
      // isSignificantMovement uses averaged velocity over history
      t += 100;
      repEvent = processAdaptiveAngle(state, 165, bicepCurlConfig, t);
      expect(state.phase).toBe('standing');

      t += 100;
      repEvent = processAdaptiveAngle(state, 155, bicepCurlConfig, t);
      expect(state.phase).toBe('standing'); // 155 >= 145, not left standing yet

      t += 100;
      repEvent = processAdaptiveAngle(state, 140, bicepCurlConfig, t);
      expect(state.phase).toBe('descending'); // 140 < 145, left standing + sufficient velocity

      t += 100;
      repEvent = processAdaptiveAngle(state, 120, bicepCurlConfig, t);
      expect(state.phase).toBe('descending');

      t += 100;
      repEvent = processAdaptiveAngle(state, 95, bicepCurlConfig, t);
      expect(state.phase).toBe('descending');

      t += 100;
      repEvent = processAdaptiveAngle(state, 65, bicepCurlConfig, t); // Reached bottom zone (<= 80)
      expect(state.phase).toBe('bottom');

      // Pause at bottom - velocity near zero to update peakAngle to actual bottom
      t += 100;
      repEvent = processAdaptiveAngle(state, 65, bicepCurlConfig, t);
      expect(state.phase).toBe('bottom');

      // Ascending - lower down (angle increases smoothly)
      // hasLeftBottom triggers at angle > bottomAngleRange.max + 10 = 90
      // Need multiple ascent steps to push out old descent velocities from history
      t += 100;
      repEvent = processAdaptiveAngle(state, 85, bicepCurlConfig, t);
      expect(state.phase).toBe('bottom'); // 85 <= 90, not left bottom yet

      t += 100;
      repEvent = processAdaptiveAngle(state, 95, bicepCurlConfig, t);
      expect(state.phase).toBe('ascending'); // 95 > 90, transitioned to ascending

      t += 100;
      repEvent = processAdaptiveAngle(state, 105, bicepCurlConfig, t);
      expect(state.phase).toBe('ascending');

      t += 100;
      repEvent = processAdaptiveAngle(state, 120, bicepCurlConfig, t);
      expect(state.phase).toBe('ascending');

      t += 100;
      repEvent = processAdaptiveAngle(state, 135, bicepCurlConfig, t);
      expect(state.phase).toBe('ascending');

      t += 100;
      repEvent = processAdaptiveAngle(state, 150, bicepCurlConfig, t);
      expect(state.phase).toBe('ascending'); // 150 < 155 (standing min), not returned yet

      // Back to standing - REP COMPLETED
      // hasReturnedToStanding triggers at angle >= standingAngleRange.min = 155
      t += 150;
      repEvent = processAdaptiveAngle(state, 170, bicepCurlConfig, t);
      expect(state.phase).toBe('standing');
      expect(repEvent).not.toBeNull();
      expect(repEvent!.repNumber).toBe(1);
      expect(repEvent!.bottomAngle).toBeLessThanOrEqual(80);
      expect(repEvent!.duration).toBeGreaterThanOrEqual(bicepCurlConfig.minRepDuration);
    });

    it('rejects reps that are too fast', () => {
      const state = createAdaptiveRepCounter(bicepCurlConfig);
      state.isCalibrated = true;
      state.standingAngleRange = { min: 155, max: 175 };
      state.bottomAngleRange = { min: 30, max: 80 };

      let t = 1000;

      // Very fast rep (< minRepDuration)
      processAdaptiveAngle(state, 130, bicepCurlConfig, t += 100);
      processAdaptiveAngle(state, 60, bicepCurlConfig, t += 100);
      processAdaptiveAngle(state, 100, bicepCurlConfig, t += 100);
      const event = processAdaptiveAngle(state, 170, bicepCurlConfig, t += 100); // Total ~400ms < 800ms

      // Should reject (though first rep might be counted due to lastTransitionTime=0)
      // Let's try second fast rep
      if (event) {
        processAdaptiveAngle(state, 130, bicepCurlConfig, t += 100);
        processAdaptiveAngle(state, 60, bicepCurlConfig, t += 100);
        processAdaptiveAngle(state, 100, bicepCurlConfig, t += 100);
        const event2 = processAdaptiveAngle(state, 170, bicepCurlConfig, t += 100);
        expect(event2).toBeNull();
      }
    });

    it('handles partial reps (not reaching bottom)', () => {
      const state = createAdaptiveRepCounter(bicepCurlConfig);
      state.isCalibrated = true;
      state.standingAngleRange = { min: 155, max: 175 };
      state.bottomAngleRange = { min: 30, max: 80 };

      let t = 1000;

      // Descend but not enough
      processAdaptiveAngle(state, 130, bicepCurlConfig, t += 200);
      processAdaptiveAngle(state, 100, bicepCurlConfig, t += 300); // Not low enough for bottom

      // Go back up without reaching bottom
      processAdaptiveAngle(state, 140, bicepCurlConfig, t += 200);
      const event = processAdaptiveAngle(state, 170, bicepCurlConfig, t += 300);

      expect(state.repCount).toBe(0);
      expect(event).toBeNull();
      expect(state.phase).toBe('standing');
    });

    it('counts multiple reps correctly', () => {
      const state = createAdaptiveRepCounter(bicepCurlConfig);
      state.isCalibrated = true;
      state.standingAngleRange = { min: 155, max: 175 };
      state.bottomAngleRange = { min: 30, max: 80 };

      // Initialize velocity history to avoid dt=1 spike on first call
      state.lastAngle = 170;
      state.lastTimestamp = 900;

      let t = 1000;
      let repCount = 0;

      for (let rep = 0; rep < 3; rep++) {
        // Standing -> Descending (angle < 145)
        // Use 300ms steps like the working single-rep test
        processAdaptiveAngle(state, 140, bicepCurlConfig, t += 300); // vel=-100, descending

        // Descending -> Bottom (angle <= 80)
        processAdaptiveAngle(state, 95, bicepCurlConfig, t += 300); // vel=-150
        processAdaptiveAngle(state, 65, bicepCurlConfig, t += 300); // vel=-100, bottom

        // Pause at bottom - velocity near zero to update peakAngle
        processAdaptiveAngle(state, 65, bicepCurlConfig, t += 100); // vel=0

        // Bottom -> Ascending (angle > 90) - need multiple gradual steps to overcome descent velocity in history
        // Use 100ms steps for more velocity samples (like the working test)
        processAdaptiveAngle(state, 85, bicepCurlConfig, t += 100); // vel=200, still bottom (85 <= 90)
        processAdaptiveAngle(state, 95, bicepCurlConfig, t += 100); // vel=100, left bottom (95 > 90) -> ascending
        processAdaptiveAngle(state, 105, bicepCurlConfig, t += 100); // vel=100
        processAdaptiveAngle(state, 120, bicepCurlConfig, t += 100); // vel=150
        processAdaptiveAngle(state, 135, bicepCurlConfig, t += 100); // vel=150
        processAdaptiveAngle(state, 150, bicepCurlConfig, t += 100); // vel=150

        // Ascending -> Standing (angle >= 155)
        processAdaptiveAngle(state, 170, bicepCurlConfig, t += 300); // vel=67, standing - rep complete
        const event = processAdaptiveAngle(state, 170, bicepCurlConfig, t += 100); // confirm standing
        if (event) repCount++;

        // Brief pause at standing between reps
        processAdaptiveAngle(state, 170, bicepCurlConfig, t += 200);
        processAdaptiveAngle(state, 170, bicepCurlConfig, t += 200);
      }

      expect(state.repCount).toBe(3);
      expect(repCount).toBe(3);
    });
  });

  describe('Squat (decreasing angle, lower body)', () => {
    it('counts a full squat rep correctly', () => {
      const state = createAdaptiveRepCounter(squatConfig);

      // Pre-calibrate
      state.isCalibrated = true;
      state.standingAngleRange = { min: 165, max: 178 };
      state.bottomAngleRange = { min: 60, max: 100 };

      let t = 1000;

      // Standing
      processAdaptiveAngle(state, 175, squatConfig, t);

      // Descend
      t += 300;
      processAdaptiveAngle(state, 130, squatConfig, t);

      // Bottom
      t += 400;
      processAdaptiveAngle(state, 80, squatConfig, t);

      // Ascend
      t += 400;
      processAdaptiveAngle(state, 130, squatConfig, t);

      // Standing - REP
      t += 500;
      const event = processAdaptiveAngle(state, 175, squatConfig, t);

      expect(event).not.toBeNull();
      expect(event!.repNumber).toBe(1);
      expect(state.repCount).toBe(1);
    });
  });

  describe('Overhead Press (increasing angle)', () => {
    it('counts a full overhead press rep correctly', () => {
      const state = createAdaptiveRepCounter(overheadPressConfig);

      // Pre-calibrate
      state.isCalibrated = true;
      state.standingAngleRange = { min: 70, max: 95 };
      state.bottomAngleRange = { min: 155, max: 180 };

      let t = 1000;

      // Standing (elbow bent)
      processAdaptiveAngle(state, 80, overheadPressConfig, t);

      // Press up - angle increases
      t += 300;
      processAdaptiveAngle(state, 120, overheadPressConfig, t);

      // Top (bottom for increasing)
      t += 400;
      processAdaptiveAngle(state, 170, overheadPressConfig, t);

      // Lower down - angle decreases
      t += 400;
      processAdaptiveAngle(state, 130, overheadPressConfig, t);

      // Back to standing - REP
      t += 500;
      const event = processAdaptiveAngle(state, 85, overheadPressConfig, t);

      expect(event).not.toBeNull();
      expect(event!.repNumber).toBe(1);
      expect(state.repCount).toBe(1);
    });
  });

  describe('Reset functionality', () => {
    it('resets all state when exercise changes', () => {
      const state = createAdaptiveRepCounter(bicepCurlConfig);
      state.isCalibrated = true;
      state.repCount = 5;
      state.phase = 'ascending';
      state.standingAngleRange = { min: 150, max: 180 };

      resetAdaptiveCounter(state, squatConfig);

      expect(state.isCalibrated).toBe(false);
      expect(state.repCount).toBe(0);
      expect(state.phase).toBe('standing');
      expect(state.standingAngleRange.min).toBe(160);
      expect(state.standingAngleRange.max).toBe(180);
      expect(state.bottomAngleRange.min).toBe(60);
      expect(state.bottomAngleRange.max).toBe(100);
    });
  });

  describe('Significant movement detection', () => {
    it('detects significant movement when velocity exceeds threshold', () => {
      const state = createAdaptiveRepCounter(bicepCurlConfig);
      state.velocityThreshold = 20;
      state.velocityHistory = [25, 30, 28, 32, 27]; // Avg ~28 > 20

      expect(isSignificantMovement(state)).toBe(true);
    });

    it('does not detect noise as significant movement', () => {
      const state = createAdaptiveRepCounter(bicepCurlConfig);
      state.velocityThreshold = 20;
      state.velocityHistory = [5, 8, 3, 7, 6]; // Avg ~6 < 20

      expect(isSignificantMovement(state)).toBe(false);
    });
  });
});