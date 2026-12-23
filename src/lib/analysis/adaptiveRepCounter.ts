import type { ExerciseConfig } from '@/types/exercise';

export interface AdaptiveRepCounterState {
  // Calibration
  isCalibrated: boolean;
  calibrationSamples: number[];
  standingAngleRange: { min: number; max: number };
  bottomAngleRange: { min: number; max: number };

  // Velocity-based detection
  velocityHistory: number[];
  lastAngle: number;
  lastTimestamp: number;

  // Rep counting (compatible with existing RepCounterState)
  phase: 'standing' | 'descending' | 'bottom' | 'ascending';
  repCount: number;
  lastTransitionTime: number;
  peakAngle: number;
  phaseStartTime: number;

  // Adaptive thresholds
  minRepDuration: number;
  velocityThreshold: number;
}

const DEFAULT_STANDING_RANGE = { min: 160, max: 180 };
const CALIBRATION_SAMPLES_NEEDED = 50; // ~5 seconds at 10Hz
const VELOCITY_HISTORY_SIZE = 10;

/** Create initial adaptive rep counter state */
export function createAdaptiveRepCounter(
  exercise: ExerciseConfig
): AdaptiveRepCounterState {
  return {
    // Calibration
    isCalibrated: false,
    calibrationSamples: [],
    standingAngleRange: { ...DEFAULT_STANDING_RANGE },
    bottomAngleRange: { ...exercise.bottomAngle },

    // Velocity
    velocityHistory: [],
    lastAngle: exercise.angleDirection === 'increasing' ? 0 : 180,
    lastTimestamp: 0,

    // Rep counting
    phase: 'standing',
    repCount: 0,
    lastTransitionTime: 0,
    peakAngle: exercise.angleDirection === 'increasing' ? 0 : 180,
    phaseStartTime: Date.now(),

    // Adaptive
    minRepDuration: exercise.minRepDuration,
    velocityThreshold: 30, // deg/s - will be adapted
  };
}

/** Calibrate standing angle range from initial frames */
export function calibrateStandingAngle(
  state: AdaptiveRepCounterState,
  angle: number
): boolean {
  if (state.isCalibrated) return true;

  state.calibrationSamples.push(angle);

  if (state.calibrationSamples.length >= CALIBRATION_SAMPLES_NEEDED) {
    const sorted = [...state.calibrationSamples].sort((a, b) => a - b);
    const p5 = sorted[Math.floor(sorted.length * 0.05)];
    const p95 = sorted[Math.floor(sorted.length * 0.95)];

    state.standingAngleRange = {
      min: Math.max(p5, DEFAULT_STANDING_RANGE.min - 20),
      max: Math.min(p95, DEFAULT_STANDING_RANGE.max + 10),
    };

    state.isCalibrated = true;
    state.calibrationSamples = []; // Free memory
    return true;
  }

  return false;
}

/** Update bottom angle range based on observed depths */
export function updateBottomAngleRange(
  state: AdaptiveRepCounterState,
  angle: number,
  exercise: ExerciseConfig
): void {
  if (!state.isCalibrated) return;

  const margin = 5;
  state.bottomAngleRange.min = Math.min(
    state.bottomAngleRange.min,
    angle - margin
  );
  state.bottomAngleRange.max = Math.max(
    state.bottomAngleRange.max,
    angle + margin
  );

  // Clamp to reasonable bounds based on exercise config
  const configBottom = exercise.bottomAngle;
  state.bottomAngleRange.min = Math.max(
    state.bottomAngleRange.min,
    configBottom.min - 20
  );
  state.bottomAngleRange.max = Math.min(
    state.bottomAngleRange.max,
    configBottom.max + 20
  );
}

/** Compute velocity and update history */
export function updateVelocity(
  state: AdaptiveRepCounterState,
  angle: number,
  timestamp: number
): number {
  if (state.lastTimestamp === 0) {
    state.lastAngle = angle;
    state.lastTimestamp = timestamp;
    return 0;
  }

  const dt = (timestamp - state.lastTimestamp) / 1000; // seconds
  if (dt <= 0) return 0;

  const velocity = (angle - state.lastAngle) / dt;

  state.velocityHistory.push(velocity);
  if (state.velocityHistory.length > VELOCITY_HISTORY_SIZE) {
    state.velocityHistory.shift();
  }

  // Adapt velocity threshold based on observed velocities
  if (state.velocityHistory.length >= 5) {
    const maxVel = Math.max(...state.velocityHistory.map(Math.abs));
    state.velocityThreshold = Math.max(20, Math.min(80, maxVel * 0.3));
  }

  state.lastAngle = angle;
  state.lastTimestamp = timestamp;

  return velocity;
}

/** Get average velocity over recent history */
export function getAverageVelocity(state: AdaptiveRepCounterState): number {
  if (state.velocityHistory.length === 0) return 0;
  return state.velocityHistory.reduce((a, b) => a + b, 0) / state.velocityHistory.length;
}

/** Check if velocity indicates movement (not noise) */
export function isSignificantMovement(state: AdaptiveRepCounterState): boolean {
  const avgVel = Math.abs(getAverageVelocity(state));
  return avgVel > state.velocityThreshold;
}

/** Direction-aware threshold checks */
export function hasLeftStanding(
  state: AdaptiveRepCounterState,
  angle: number,
  exercise: ExerciseConfig
): boolean {
  const { standingAngleRange } = state;
  const increasing = exercise.angleDirection === 'increasing';

  return increasing
    ? angle > standingAngleRange.max + 10
    : angle < standingAngleRange.min - 10;
}

export function hasReachedBottom(
  state: AdaptiveRepCounterState,
  angle: number,
  exercise: ExerciseConfig
): boolean {
  const { bottomAngleRange } = state;
  const increasing = exercise.angleDirection === 'increasing';

  return increasing
    ? angle >= bottomAngleRange.min
    : angle <= bottomAngleRange.max;
}

export function hasReturnedToStanding(
  state: AdaptiveRepCounterState,
  angle: number,
  exercise: ExerciseConfig
): boolean {
  const { standingAngleRange } = state;
  const increasing = exercise.angleDirection === 'increasing';

  return increasing
    ? angle <= standingAngleRange.max
    : angle >= standingAngleRange.min;
}

export function hasLeftBottom(
  state: AdaptiveRepCounterState,
  angle: number,
  exercise: ExerciseConfig
): boolean {
  const { bottomAngleRange } = state;
  const increasing = exercise.angleDirection === 'increasing';

  return increasing
    ? angle < bottomAngleRange.min - 10
    : angle > bottomAngleRange.max + 10;
}

/** Better peak detection using velocity + angle */
export function isBetterPeak(
  state: AdaptiveRepCounterState,
  angle: number,
  velocity: number,
  exercise: ExerciseConfig
): boolean {
  const increasing = exercise.angleDirection === 'increasing';

  // At bottom, velocity should be near zero (changing direction)
  const nearZeroVelocity = Math.abs(velocity) < 10;

  if (!nearZeroVelocity) return false;

  return increasing
    ? angle > state.peakAngle
    : angle < state.peakAngle;
}

/** Main processing function - returns rep event if completed */
export interface AdaptiveRepEvent {
  repNumber: number;
  duration: number;
  bottomAngle: number;
  timestamp: number;
  velocityProfile: number[]; // For analysis
}

export function processAdaptiveAngle(
  state: AdaptiveRepCounterState,
  angle: number,
  exercise: ExerciseConfig,
  timestamp: number = Date.now()
): AdaptiveRepEvent | null {
  // Calibrate if not done
  if (!state.isCalibrated && state.phase === 'standing') {
    calibrateStandingAngle(state, angle);
    // Use exercise defaults until calibrated
    state.standingAngleRange = exercise.standingAngle;
    state.bottomAngleRange = exercise.bottomAngle;
  }

  // Update velocity
  const velocity = updateVelocity(state, angle, timestamp);
  const prevPhase = state.phase;

  // Phase transitions with velocity awareness
  switch (state.phase) {
    case 'standing':
      if (hasLeftStanding(state, angle, exercise) && isSignificantMovement(state)) {
        state.phase = 'descending';
        state.phaseStartTime = timestamp;
        state.peakAngle = angle;
      }
      break;

    case 'descending':
      if (isBetterPeak(state, angle, velocity, exercise)) {
        state.peakAngle = angle;
      }
      if (hasReachedBottom(state, angle, exercise)) {
        state.phase = 'bottom';
        state.phaseStartTime = timestamp;
      }
      // Abort if returned without reaching bottom
      if (hasReturnedToStanding(state, angle, exercise)) {
        state.phase = 'standing';
        state.phaseStartTime = timestamp;
        state.peakAngle = exercise.angleDirection === 'increasing' ? 0 : 180;
      }
      break;

    case 'bottom':
      if (isBetterPeak(state, angle, velocity, exercise)) {
        state.peakAngle = angle;
      }
      if (hasLeftBottom(state, angle, exercise) && isSignificantMovement(state)) {
        state.phase = 'ascending';
        state.phaseStartTime = timestamp;
      }
      break;

    case 'ascending':
      if (hasReturnedToStanding(state, angle, exercise)) {
        const repDuration = timestamp - state.lastTransitionTime;

        if (state.lastTransitionTime === 0 || repDuration >= state.minRepDuration) {
          state.repCount++;

          const event: AdaptiveRepEvent = {
            repNumber: state.repCount,
            duration: repDuration,
            bottomAngle: state.peakAngle,
            timestamp,
            velocityProfile: [...state.velocityHistory],
          };

          state.phase = 'standing';
          state.lastTransitionTime = timestamp;
          state.phaseStartTime = timestamp;
          state.peakAngle = exercise.angleDirection === 'increasing' ? 0 : 180;

          // Update bottom range for next rep
          updateBottomAngleRange(state, state.peakAngle, exercise);

          return event;
        }

        // Too fast - reject
        state.phase = 'standing';
        state.phaseStartTime = timestamp;
        state.peakAngle = exercise.angleDirection === 'increasing' ? 0 : 180;
      }
      break;
  }

  if (state.phase !== prevPhase) {
    state.phaseStartTime = timestamp;
  }

  return null;
}

/** Reset counter for new exercise/set */
export function resetAdaptiveCounter(
  state: AdaptiveRepCounterState,
  exercise: ExerciseConfig
): void {
  state.isCalibrated = false;
  state.calibrationSamples = [];
  state.standingAngleRange = { ...DEFAULT_STANDING_RANGE };
  state.bottomAngleRange = { ...exercise.bottomAngle };
  state.velocityHistory = [];
  state.lastAngle = exercise.angleDirection === 'increasing' ? 0 : 180;
  state.lastTimestamp = 0;
  state.phase = 'standing';
  state.repCount = 0;
  state.lastTransitionTime = 0;
  state.peakAngle = exercise.angleDirection === 'increasing' ? 0 : 180;
  state.phaseStartTime = Date.now();
  state.minRepDuration = exercise.minRepDuration;
  state.velocityThreshold = 30;
}