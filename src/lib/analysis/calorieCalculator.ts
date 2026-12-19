import type { FitnessProfile } from '@/types/user';
import type { ExerciseConfig } from '@/types/exercise';
import type { RepLog } from '@/types/session';

/**
 * MET (Metabolic Equivalent of Task) values for different exercises
 * Source: Compendium of Physical Activities
 */
export const EXERCISE_METS: Record<string, number> = {
  squat: 5.0, // Weight lifting, squats, heavy effort
  pushup: 8.0, // Calisthenics, pushups, vigorous
  romanianDeadlift: 5.0, // Weight lifting, deadlifts
  overheadPress: 4.0, // Weight lifting, overhead press
  bicepCurl: 3.5, // Weight lifting, bicep curls
  shoulderExternalRotation: 2.5, // Light resistance exercise
  kneeExtension: 3.5, // Weight machine, leg extension
  gluteBridge: 3.5, // Hip thrust/bridge
  warriorII: 3.0, // Yoga, standing poses
  treePose: 2.5, // Yoga, balance poses
  // Default fallback
  default: 4.0,
};

/**
 * Calculate calories burned during an exercise session
 * Uses MET formula: Calories = MET × weight (kg) × duration (hours)
 * Adjusted for intensity based on form score and rep quality
 */
export function calculateSessionCalories(
  exercise: ExerciseConfig,
  profile: FitnessProfile,
  durationSeconds: number,
  repLog: RepLog[],
  avgFormScore: number
): number {
  const met = EXERCISE_METS[exercise.id] ?? EXERCISE_METS.default;
  const weightKg = profile.weightKg;
  const durationHours = durationSeconds / 3600;

  // Base calories from MET formula
  let calories = met * weightKg * durationHours;

  // Adjust for intensity based on average form score
  // Higher form score = better muscle engagement = slightly more calories
  const formIntensityFactor = 0.8 + (avgFormScore / 100) * 0.4; // 0.8 to 1.2
  calories *= formIntensityFactor;

  // Adjust for rep density (reps per minute)
  if (repLog.length > 0 && durationSeconds > 0) {
    const repsPerMinute = (repLog.length / durationSeconds) * 60;
    // Normal range: 5-15 reps/min for strength training
    const densityFactor = Math.min(1.3, Math.max(0.8, repsPerMinute / 10));
    calories *= densityFactor;
  }

  // Round to nearest integer
  return Math.round(calories);
}

/**
 * Calculate estimated calories per rep
 */
export function calculateCaloriesPerRep(
  exercise: ExerciseConfig,
  profile: FitnessProfile,
  durationSeconds: number,
  repCount: number,
  avgFormScore: number
): number {
  if (repCount === 0) return 0;
  const totalCalories = calculateSessionCalories(exercise, profile, durationSeconds, [], avgFormScore);
  return Math.round(totalCalories / repCount);
}

/**
 * Get MET value for an exercise
 */
export function getExerciseMET(exerciseId: string): number {
  return EXERCISE_METS[exerciseId] ?? EXERCISE_METS.default;
}

/**
 * Format calories for display
 */
export function formatCalories(calories: number): string {
  if (calories < 1) return '< 1 kcal';
  if (calories < 10) return `${calories.toFixed(1)} kcal`;
  return `${calories} kcal`;
}

/**
 * Calculate workout intensity zone based on METs and user profile
 */
export function getIntensityZone(met: number, profile: FitnessProfile): 'light' | 'moderate' | 'vigorous' {
  // Adjust MET thresholds based on fitness level
  const thresholds = {
    beginner: { moderate: 3.5, vigorous: 5.5 },
    intermediate: { moderate: 4.0, vigorous: 6.5 },
    advanced: { moderate: 4.5, vigorous: 7.5 },
  };

  const t = thresholds[profile.level];
  if (met >= t.vigorous) return 'vigorous';
  if (met >= t.moderate) return 'moderate';
  return 'light';
}

/**
 * Get intensity zone color for UI
 */
export function getIntensityColor(zone: 'light' | 'moderate' | 'vigorous'): string {
  switch (zone) {
    case 'light': return 'text-green-400';
    case 'moderate': return 'text-yellow-400';
    case 'vigorous': return 'text-red-400';
  }
}

/**
 * Get intensity zone label
 */
export function getIntensityLabel(zone: 'light' | 'moderate' | 'vigorous'): string {
  switch (zone) {
    case 'light': return 'Light';
    case 'moderate': return 'Moderate';
    case 'vigorous': return 'Vigorous';
  }
}