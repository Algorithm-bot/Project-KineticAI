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
import {
  detectExerciseMismatch,
  getPrimaryAngle,
  createJointGroupHistory,
  type JointGroupHistory,
  MISMATCH_FRAMES_TO_TRIGGER,
  CLEAR_FRAMES_TO_RESET,
  WARNING_REPEAT_MS,
  NO_PERSON_FRAMES_TO_TRIGGER,
  NO_PERSON_CLEAR_FRAMES,
  MIN_FRAMES_FOR_DETECTION,
  HISTORY_FRAMES,
} from '@/lib/analysis/exerciseDetection';

interface UseExerciseSessionOptions {
  exercise: ExerciseConfig | null;
  landmarksRef: React.RefObject<Landmark[]>;
  jointAnglesRef: React.RefObject<JointAngle[]>;
}

/**
 * Main session controller hook.
 * Processes each frame's joint angles through the adaptive rep counter, form scorer,
 * fatigue detector, and coaching cue generator.
 */
export function useExerciseSession({
  exercise,
  landmarksRef,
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
    noPersonStreakRef.current = 0;
    personDetectedStreakRef.current = 0;
    noPersonActiveRef.current = false;
    jointGroupHistoryRef.current = createJointGroupHistory();
  }, []);

  // Person detection state
  const noPersonStreakRef = useRef(0);
  const personDetectedStreakRef = useRef(0);
  const noPersonActiveRef = useRef(false);
  const lastNoPersonWarnRef = useRef(0);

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
      const landmarks = landmarksRef.current;
      const angles = jointAnglesRef.current;
      const now = Date.now();
      const store = storeRef.current;
      const adaptiveCounter = adaptiveCounterRef.current!;

      // ===== PERSON DETECTION =====
      // Check if person is currently visible (has landmarks with sufficient confidence)
      const hasPerson = landmarks && landmarks.length > 0;
      const hasValidAngles = angles && angles.length > 0;

      // Update person detection streaks
      if (hasPerson && hasValidAngles) {
        personDetectedStreakRef.current++;
        noPersonStreakRef.current = 0;
      } else {
        noPersonStreakRef.current++;
        personDetectedStreakRef.current = 0;
      }

      // Trigger "no person" warning after threshold
      if (noPersonStreakRef.current >= NO_PERSON_FRAMES_TO_TRIGGER) {
        noPersonActiveRef.current = true;
      }
      // Clear "no person" state when person is detected again
      if (personDetectedStreakRef.current >= NO_PERSON_CLEAR_FRAMES) {
        noPersonActiveRef.current = false;
      }

      // Show "no person" warning (throttled)
      if (
        noPersonActiveRef.current &&
        now - lastNoPersonWarnRef.current >= WARNING_REPEAT_MS
      ) {
        lastNoPersonWarnRef.current = now;
        lastCueTimeRef.current = now;
        store.setCurrentCue({
          message: '⚠️ No person detected. Please step into the camera frame.',
          severity: 'warning',
          jointName: 'no-person',
          timestamp: now,
        });
      }

      // If no person detected, clear joint group history and skip analysis
      if (!hasPerson || !hasValidAngles) {
        // Gradually decay joint group history when no person
        if (noPersonStreakRef.current > 5) {
          const groups = jointGroupHistoryRef.current;
          (Object.keys(groups) as Array<keyof JointGroupHistory>).forEach((group) => {
            if (groups[group].length > 0) groups[group].shift();
          });
        }
        return;
      }

      // ===== TRACK ALL JOINT GROUPS (only when person is detected) =====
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

      // ===== WRONG EXERCISE DETECTION (only when person is clearly detected) =====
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
  }, [status, exercise, jointAnglesRef, landmarksRef]);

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