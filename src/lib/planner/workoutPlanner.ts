import type { FitnessProfile, FitnessGoal, FitnessLevel, Equipment } from '@/types/user';
import { EXERCISE_REGISTRY, EXERCISE_LIST } from '@/data/exercises';
import type { ExerciseConfig } from '@/types/exercise';

export interface WeeklyPlan {
  weekNumber: number;
  days: DayPlan[];
}

export interface DayPlan {
  dayOfWeek: number; // 0 = Sunday, 6 = Saturday
  label: string;
  isRestDay: boolean;
  exercises: ExercisePlan[];
  estimatedDurationMinutes: number;
  focus: string;
}

export interface ExercisePlan {
  exerciseId: string;
  exerciseName: string;
  sets: number;
  reps: number | string; // e.g., "8-12" or "30s" for holds
  restSeconds: number;
  rpe?: number; // Rate of Perceived Exertion
  notes?: string;
}

/**
 * Exercise categories for planning - using actual exercise IDs from the registry
 */
const EXERCISE_CATEGORIES = {
  'lower-body-strength': ['squat', 'romanian-deadlift', 'glute-bridge', 'knee-extension'],
  'upper-body-strength': ['pushup', 'overhead-press', 'bicep-curl', 'shoulder-external-rotation'],
  'physio-rehab': ['shoulder-external-rotation', 'knee-extension', 'glute-bridge'],
  'yoga-mobility': ['warrior-ii', 'tree-pose'],
} as const;

/**
 * Get exercises available for user's equipment
 */
function getAvailableExercises(equipment: Equipment[]): ExerciseConfig[] {
  return EXERCISE_LIST.filter((exercise) => {
    if (exercise.equipment.length === 0 || exercise.equipment.includes('none')) return true; // Bodyweight exercises always available
    return exercise.equipment.some((eq) => equipment.includes(eq));
  });
}

/**
 * Get exercises by category and equipment
 */
function getExercisesByCategory(
  category: keyof typeof EXERCISE_CATEGORIES,
  equipment: Equipment[]
): ExerciseConfig[] {
  const exerciseIds = EXERCISE_CATEGORIES[category];
  return exerciseIds
    .map((id) => EXERCISE_REGISTRY[id])
    .filter((ex): ex is ExerciseConfig => ex !== undefined && isEquipmentAvailable(ex, equipment));
}

function isEquipmentAvailable(exercise: ExerciseConfig, equipment: Equipment[]): boolean {
  if (exercise.equipment.length === 0 || exercise.equipment.includes('none')) return true;
  return exercise.equipment.some((eq) => equipment.includes(eq));
}

/**
 * Calculate sets/reps based on goal and level
 */
function getSetsRepsForGoal(
  _goal: FitnessGoal,
  level: FitnessLevel,
  exerciseType: 'strength' | 'hypertrophy' | 'endurance' | 'mobility'
): { sets: number; reps: number | string; restSeconds: number; rpe?: number } {
  const baseConfig = {
    strength: { sets: 4, reps: '4-6', restSeconds: 180, rpe: 8 },
    hypertrophy: { sets: 3, reps: '8-12', restSeconds: 90, rpe: 7 },
    endurance: { sets: 3, reps: '15-20', restSeconds: 60, rpe: 6 },
    mobility: { sets: 2, reps: '30-60s', restSeconds: 30, rpe: 5 },
  };

  const config = baseConfig[exerciseType];

  // Adjust for level
  const levelMultiplier = {
    beginner: 0.8,
    intermediate: 1.0,
    advanced: 1.2,
  }[level];

  return {
    ...config,
    sets: Math.max(2, Math.round(config.sets * levelMultiplier)),
    restSeconds: Math.round(config.restSeconds / levelMultiplier),
  };
}

/**
 * Generate a single day's workout plan
 */
function generateDayPlan(
  dayOfWeek: number,
  profile: FitnessProfile,
  availableExercises: ExerciseConfig[],
  dayType: 'strength' | 'mobility' | 'active-recovery' | 'rest'
): DayPlan {
  const dayLabels = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  if (dayType === 'rest') {
    return {
      dayOfWeek,
      label: dayLabels[dayOfWeek],
      isRestDay: true,
      exercises: [],
      estimatedDurationMinutes: 0,
      focus: 'Rest & Recovery',
    };
  }

  if (dayType === 'active-recovery') {
    const mobilityExercises = availableExercises.filter((ex) =>
      EXERCISE_CATEGORIES['yoga-mobility'].includes(ex.id as any)
    );

    const exercises: ExercisePlan[] = mobilityExercises.slice(0, 3).map((ex) => ({
      exerciseId: ex.id,
      exerciseName: ex.name,
      sets: 2,
      reps: '30-60s',
      restSeconds: 30,
      rpe: 4,
      notes: 'Focus on breathing and control',
    }));

    return {
      dayOfWeek,
      label: dayLabels[dayOfWeek],
      isRestDay: false,
      exercises,
      estimatedDurationMinutes: 15,
      focus: 'Mobility & Active Recovery',
    };
  }

  // Strength/Hypertrophy/Endurance day
  const isUpperBody = dayOfWeek % 2 === 1; // Alternate upper/lower
  const category = isUpperBody ? 'upper-body-strength' : 'lower-body-strength';
  const categoryExercises = getExercisesByCategory(category, profile.equipment);

  // Select exercises based on goal
  let exerciseType: 'strength' | 'hypertrophy' | 'endurance' = 'hypertrophy';
  if (profile.goal === 'strength') exerciseType = 'strength';
  else if (profile.goal === 'endurance') exerciseType = 'endurance';
  else if (profile.goal === 'hypertrophy') exerciseType = 'hypertrophy';

  // Pick 3-4 exercises
  const selectedExercises = categoryExercises.slice(0, profile.level === 'beginner' ? 3 : 4);

  const exercises: ExercisePlan[] = selectedExercises.map((ex) => {
    const { sets, reps, restSeconds, rpe } = getSetsRepsForGoal(profile.goal, profile.level, exerciseType);
    const firstCue = Object.values(ex.coachingCues)[0];
    return {
      exerciseId: ex.id,
      exerciseName: ex.name,
      sets,
      reps,
      restSeconds,
      rpe,
      notes: firstCue || 'Focus on form quality',
    };
  });

  const estimatedDurationMinutes = Math.round(
    exercises.reduce((sum, ex) => sum + ex.sets * (typeof ex.reps === 'number' ? ex.reps * 4 : 45) + ex.restSeconds, 0) / 60
  );

  return {
    dayOfWeek,
    label: dayLabels[dayOfWeek],
    isRestDay: false,
    exercises,
    estimatedDurationMinutes,
    focus: isUpperBody ? 'Upper Body' : 'Lower Body',
  };
}

/**
 * Generate weekly workout plan based on user profile
 */
export function generateWeeklyPlan(
  profile: FitnessProfile,
  weekNumber: number = 1
): WeeklyPlan {
  const availableExercises = getAvailableExercises(profile.equipment);
  const daysPerWeek = profile.daysPerWeek;

  // Determine which days to train (spread evenly)
  const trainingDays = getTrainingDays(daysPerWeek);

  const days: DayPlan[] = [];

  for (let day = 0; day < 7; day++) {
    if (!trainingDays.includes(day)) {
      // Rest day
      days.push(generateDayPlan(day, profile, availableExercises, 'rest'));
    } else if (day % 7 === 6 || (daysPerWeek >= 5 && day % 3 === 2)) {
      // Mobility/active recovery day (Sunday or every 3rd training day for high frequency)
      days.push(generateDayPlan(day, profile, availableExercises, 'active-recovery'));
    } else {
      // Strength day
      days.push(generateDayPlan(day, profile, availableExercises, 'strength'));
    }
  }

  return {
    weekNumber,
    days,
  };
}

/**
 * Get training days spread evenly across the week
 */
function getTrainingDays(daysPerWeek: number): number[] {
  // Default training days (Monday=1, Tuesday=2, etc.)
  const defaultDays: Record<number, number[]> = {
    1: [1], // Monday
    2: [1, 4], // Mon, Thu
    3: [1, 3, 5], // Mon, Wed, Fri
    4: [1, 2, 4, 5], // Mon, Tue, Thu, Fri
    5: [1, 2, 3, 5, 6], // Mon-Fri except Wed
    6: [1, 2, 3, 4, 5, 6], // Mon-Sat
    7: [0, 1, 2, 3, 4, 5, 6], // Every day
  };

  return defaultDays[daysPerWeek] ?? defaultDays[3];
}

/**
 * Generate a progressive plan for multiple weeks
 */
export function generateProgressivePlan(
  profile: FitnessProfile,
  totalWeeks: number = 4
): WeeklyPlan[] {
  const plans: WeeklyPlan[] = [];

  for (let week = 1; week <= totalWeeks; week++) {
    const plan = generateWeeklyPlan(profile, week);

    // Apply progressive overload
    plan.days.forEach((day) => {
      if (!day.isRestDay && day.exercises.length > 0) {
        day.exercises.forEach((exercise) => {
          // Increase volume/intensity each week
          if (typeof exercise.reps === 'number') {
            exercise.reps = Math.min(exercise.reps + week - 1, 20);
          } else if (exercise.reps.includes('-')) {
            const [min, max] = exercise.reps.split('-').map(Number);
            exercise.reps = `${Math.min(min + week - 1, 15)}-${Math.min(max + week - 1, 20)}`;
          }

          // Slightly decrease rest for advanced
          if (profile.level === 'advanced' && week > 2) {
            exercise.restSeconds = Math.max(60, exercise.restSeconds - 15 * (week - 2));
          }
        });
      }
    });

    plans.push(plan);
  }

  return plans;
}

/**
 * Get a simple text representation of the plan
 */
export function formatPlanText(plan: WeeklyPlan): string {
  let text = `Week ${plan.weekNumber}\n\n`;

  plan.days.forEach((day) => {
    text += `${day.label}: `;
    if (day.isRestDay) {
      text += 'Rest\n';
    } else {
      text += `${day.focus} (${day.estimatedDurationMinutes}min)\n`;
      day.exercises.forEach((ex) => {
        text += `  • ${ex.exerciseName}: ${ex.sets}×${ex.reps} @RPE${ex.rpe}\n`;
      });
    }
    text += '\n';
  });

  return text;
}