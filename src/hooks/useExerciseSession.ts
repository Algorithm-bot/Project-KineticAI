import { useCallback, useEffect, useRef } from 'react';
import type { ExerciseConfig } from '@/types/exercise';
import type { JointAngle, Landmark } from '@/types/pose';
import { useSessionStore } from '@/stores/sessionStore';
import { createRepCounter, processAngle, type RepCounterState } from '@/lib/analysis/repCounter';
import {
  createAdaptiveRepCounter,
  processAdaptiveAngle,
  resetAdaptiveCounter,
  type AdaptiveRepCounterState,
} from '@/lib/analysis/adaptiveRepCounter';
import { scoreRep } from '@/lib/analysis/formScorer';
import { detectFatigue } from '@/lib/analysis/fatigueDetector';
import { generateCue } from '@/lib/coaching/ruleBasedCues';
import { computeSymmetryScore } from '@/lib/analysis/jointAngleEngine';
import { MIN_VISIBILITY_FOR_REP_COUNTING } from '@/data/constants';

interface UseExerciseSessionOptions {
  exercise: ExerciseConfig | null;
  landmarksRef: React.RefObject<Landmark[]>;
  jointAnglesRef: React.RefObject<JointAngle[]>;
}

type JointGroupHistory = {
  shoulders: number[];
  elbows: number[];
  wrists: number[];
  hips: number[];
  knees: number[];
  ankles: number[];
  spine: number[];
};

const createJointGroupHistory = (): JointGroupHistory => ({
  shoulders: [],
  elbows: [],
  wrists: [],
  hips: [],
  knees: [],
  ankles: [],
  spine: [],
});

// Detection tuning
const HISTORY_FRAMES = 30; // ~3s at 10Hz
const MIN_FRAMES_FOR_DETECTION = 15;
const MISMATCH_FRAMES_TO_TRIGGER = 3;
const CLEAR_FRAMES_TO_RESET = 8;
const WARNING_REPEAT_MS = 3000;
const LOWER_BODY_MOVING = 25;
const UPPER_BODY_MOVING = 15;
const LOWER_BODY_STILL_THRESHOLD = 25;

/**
 * Main session controller hook.
 * Processes each frame's joint angles through the adaptive rep counter, form scorer,
 * fatigue detector, and coaching cue generator.
 */
export function useExerciseSession({
  exercise,
  // landmarksRef reserved for calibration (Phase 6)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  landmarksRef: _landmarksRef,
  jointAnglesRef,
}: UseExerciseSessionOptions) {
  // Use adaptive rep counter as primary, fallback to original for compatibility
  const adaptiveCounterRef = useRef<AdaptiveRepCounterState | null>(null);
  const repCounterRef = useRef<RepCounterState>(createRepCounter());
  const lastCueTimeRef = useRef(0);
  const eccentricStartRef = useRef(0);
  const lastWrongExerciseWarnRef = useRef(0);

  // Wrong-exercise detection state
  const mismatchStreakRef = useRef(0);
  const clearStreakRef = useRef(0);
  const mismatchActiveRef = useRef(false);
  const jointGroupHistoryRef = useRef<JointGroupHistory>(createJointGroupHistory());

  const status = useSessionStore((s) => s.status);
  const startSession = useSessionStore((s) => s.startSession);
  const endSession = useSessionStore((s) => s.endSession);
  const resetSession = useSessionStore((s) => s.resetSession);

  // Use refs for hot-path store actions to avoid effect recreation
  const storeRef = useRef(useSessionStore.getState());
  useEffect(() => {
    const unsub = useSessionStore.subscribe((state) => {
      storeRef.current = state;
    });
    return unsub;
  }, []);

  const resetMismatchState = useCallback(() => {
    mismatchStreakRef.current = 0;
    clearStreakRef.current = 0;
    mismatchActiveRef.current = false;
    lastWrongExerciseWarnRef.current = 0;
    jointGroupHistoryRef.current = createJointGroupHistory();
  }, []);

  // Initialize/reset adaptive counter when exercise changes
  useEffect(() => {
    if (exercise) {
      adaptiveCounterRef.current = createAdaptiveRepCounter(exercise);
      repCounterRef.current = createRepCounter();
      resetMismatchState();
    }
  }, [exercise?.id, resetMismatchState]);

  // Main analysis loop — polls at 10Hz
  useEffect(() => {
    if (status !== 'active' || !exercise || !adaptiveCounterRef.current) return;

    const interval = setInterval(() => {
      const angles = jointAnglesRef.current;
      if (!angles || angles.length === 0) return;

      const now = Date.now();
      const store = storeRef.current;
      const adaptiveCounter = adaptiveCounterRef.current!;

      // ===== TRACK ALL JOINT GROUPS (runs even if primary angle is missing) =====
      const groups = jointGroupHistoryRef.current;
      const addToGroup = (group: keyof JointGroupHistory, angle: number) => {
        groups[group].push(angle);
        if (groups[group].length > HISTORY_FRAMES) groups[group].shift();
      };

      angles.forEach((a) => {
        // Only track high-confidence angles for reliable detection
        if (a.confidence < MIN_VISIBILITY_FOR_REP_COUNTING) return;

        const name = a.name.toLowerCase();
        if (name.includes('shoulder')) addToGroup('shoulders', a.angle);
        else if (name.includes('elbow')) addToGroup('elbows', a.angle);
        else if (name.includes('wrist')) addToGroup('wrists', a.angle);
        else if (name.includes('hip')) addToGroup('hips', a.angle);
        else if (name.includes('knee')) addToGroup('knees', a.angle);
        else if (name.includes('ankle')) addToGroup('ankles', a.angle);
        else if (name.includes('spine') || name.includes('torso')) addToGroup('spine', a.angle);
      });

      // ===== WRONG EXERCISE DETECTION =====
      const maxHistory = Math.max(...Object.values(groups).map((h) => h.length));
      if (maxHistory >= MIN_FRAMES_FOR_DETECTION) {
        const groupVariance: Record<string, number> = {};
        (Object.keys(groups) as Array<keyof JointGroupHistory>).forEach((group) => {
          const h = groups[group];
          if (h.length >= 10) groupVariance[group] = Math.max(...h) - Math.min(...h);
        });

        const reason = detectExerciseMismatch(groupVariance, exercise);

        // Debounce: consistent mismatch to start, consistent clean data to clear
        if (reason) {
          mismatchStreakRef.current++;
          clearStreakRef.current = 0;
        } else {
          clearStreakRef.current++;
          mismatchStreakRef.current = 0;
        }
        if (mismatchStreakRef.current >= MISMATCH_FRAMES_TO_TRIGGER) {
          mismatchActiveRef.current = true;
        }
        if (clearStreakRef.current >= CLEAR_FRAMES_TO_RESET) {
          mismatchActiveRef.current = false;
        }

        if (
          reason &&
          mismatchActiveRef.current &&
          now - lastWrongExerciseWarnRef.current >= WARNING_REPEAT_MS
        ) {
          lastWrongExerciseWarnRef.current = now;
          lastCueTimeRef.current = now;
          store.setCurrentCue({
            message: `⚠️ ${reason} Please do ${exercise.name}.`,
            severity: 'critical',
            jointName: 'exercise-mismatch',
            timestamp: now,
          });
        }
      }

      // While the wrong exercise is being done, don't count reps or show other cues
      if (mismatchActiveRef.current) return;

      // ===== REP COUNTING (Adaptive) =====
      const primaryAngle = getPrimaryAngle(angles, exercise);
      if (primaryAngle === null) return;

      // Track eccentric phase start for form scoring
      if (adaptiveCounter.phase === 'standing') {
        eccentricStartRef.current = now;
      }

      // Process through adaptive rep counter
      const repEvent = processAdaptiveAngle(adaptiveCounter, primaryAngle, exercise, now);

      // Also update legacy counter for compatibility
      processAngle(repCounterRef.current, primaryAngle, exercise, now);

      if (repEvent) {
        // Rep completed — score it
        const symmetryScore = computeSymmetryScore(angles);
        const eccentricDuration = now - eccentricStartRef.current;
        const returnedToStart =
          exercise.angleDirection === 'increasing'
            ? primaryAngle <= exercise.standingAngle.max
            : primaryAngle >= exercise.standingAngle.min;

        const score = scoreRep(
          repEvent.bottomAngle,
          angles,
          exercise,
          eccentricDuration,
          returnedToStart,
        );

        const repData = {
          repNumber: repEvent.repNumber,
          formScore: score.total,
          duration: repEvent.duration,
          primaryAngle: repEvent.bottomAngle,
          symmetryScore,
          depthAchieved:
            exercise.angleDirection === 'increasing'
              ? repEvent.bottomAngle >= exercise.bottomAngle.min
              : repEvent.bottomAngle <= exercise.bottomAngle.max,
          timestamp: repEvent.timestamp,
          phase: 'standing' as const,
        };

        store.incrementRep(repData);
        store.setCurrentFormScore(score.total);

        // Check fatigue after each rep (read latest repLog from store)
        const fatigueAlert = detectFatigue(store.repLog);
        if (fatigueAlert) {
          store.setCurrentCue({
            message: fatigueAlert.message,
            severity: fatigueAlert.severity === 'critical' ? 'critical' : 'warning',
            jointName: fatigueAlert.type,
            timestamp: now,
          });
          lastCueTimeRef.current = now;
        }
      }

      // Generate real-time coaching cues (throttled to every 3 seconds)
      if (now - lastCueTimeRef.current > 3000) {
        const symmetryScore = computeSymmetryScore(angles);
        const cue = generateCue(angles, exercise, adaptiveCounter.phase, symmetryScore);
        if (cue) {
          store.setCurrentCue(cue);
          lastCueTimeRef.current = now;
        }
      }
    }, 100); // 10Hz — sufficient for rep counting

    return () => clearInterval(interval);
  }, [status, exercise, jointAnglesRef]);

  const handleStart = useCallback(() => {
    if (!exercise || !adaptiveCounterRef.current) return;
    resetAdaptiveCounter(adaptiveCounterRef.current, exercise);
    repCounterRef.current = createRepCounter();
    resetMismatchState();
    eccentricStartRef.current = Date.now();
    startSession(exercise.id, exercise.name, exercise.targetReps, exercise.targetSets);
  }, [exercise, startSession, resetMismatchState]);

  const handleEnd = useCallback(() => {
    endSession();
  }, [endSession]);

  const handleReset = useCallback(() => {
    if (exercise && adaptiveCounterRef.current) {
      resetAdaptiveCounter(adaptiveCounterRef.current, exercise);
    }
    repCounterRef.current = createRepCounter();
    resetMismatchState();
    resetSession();
  }, [exercise, resetSession, resetMismatchState]);

  return {
    repCounterRef,
    adaptiveCounterRef,
    handleStart,
    handleEnd,
    handleReset,
  };
}

/** Extract the primary joint angle from the angles array based on exercise config */
function getPrimaryAngle(angles: JointAngle[], exercise: ExerciseConfig): number | null {
  const vertexNames: Record<number, string> = {
    25: 'Left Knee', 26: 'Right Knee',
    23: 'Left Hip', 24: 'Right Hip',
    13: 'Left Elbow', 14: 'Right Elbow',
    11: 'Left Shoulder', 12: 'Right Shoulder',
    27: 'Left Ankle', 28: 'Right Ankle',
  };

  const jointName = vertexNames[exercise.primaryJoint.vertex];
  if (!jointName) return null;

  const angleObj = angles.find((a) => a.name === jointName);
  if (!angleObj) return null;

  // Check confidence for reliable rep counting
  if (angleObj.confidence < MIN_VISIBILITY_FOR_REP_COUNTING) {
    return null;
  }

  return angleObj.angle;
}

/** Map exercise primary joint config to a joint name for display */
function getPrimaryJointName(exercise: ExerciseConfig): string {
  const vertexNames: Record<number, string> = {
    25: 'Knee', 26: 'Knee',
    23: 'Hip', 24: 'Hip',
    13: 'Elbow', 14: 'Elbow',
    11: 'Shoulder', 12: 'Shoulder',
    27: 'Ankle', 28: 'Ankle',
  };
  return vertexNames[exercise.primaryJoint.vertex] ?? 'Joint';
}

type MovementType = 'upper-isolation' | 'upper-compound' | 'lower-body' | 'full-body' | 'unknown';

/** Classify exercise into a movement type for pattern matching */
function getExerciseMovementType(exercise: ExerciseConfig): MovementType {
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

/**
 * Compare observed joint-group movement against what the selected exercise expects.
 * Returns a user-facing reason if there is a clear mismatch, otherwise null.
 */
function detectExerciseMismatch(
  groupVariance: Record<string, number>,
  exercise: ExerciseConfig,
): string | null {
  const expected = getExerciseMovementType(exercise);
  if (expected === 'unknown' || expected === 'full-body') return null;

  const g = (k: string) => groupVariance[k] || 0;
  const lower = Math.max(g('hips'), g('knees'), g('ankles'));
  const upper = Math.max(g('shoulders'), g('elbows'), g('wrists'));

  // Upper-body exercise but legs are clearly moving (e.g. curl -> squat)
  if (
    (expected === 'upper-isolation' || expected === 'upper-compound') &&
    lower > LOWER_BODY_MOVING &&
    lower > upper
  ) {
    return `You're doing a leg exercise, not ${exercise.name}. Keep your legs still.`;
  }

  // Lower-body exercise but legs are barely moving while arms are
  if (expected === 'lower-body' && upper > UPPER_BODY_MOVING && lower < LOWER_BODY_STILL_THRESHOLD) {
    return `You're doing an arm exercise, not ${exercise.name}. Use your legs.`;
  }

  return null;
}