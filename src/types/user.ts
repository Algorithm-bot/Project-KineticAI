export type FitnessGoal =
  | 'strength'
  | 'hypertrophy'
  | 'weight-loss'
  | 'endurance'
  | 'mobility'
  | 'general-fitness';

export type FitnessLevel = 'beginner' | 'intermediate' | 'advanced';

export type Equipment =
  | 'none'
  | 'dumbbells'
  | 'barbell'
  | 'kettlebell'
  | 'bands'
  | 'pullup-bar'
  | 'bench'
  | 'cable-machine';

export type Sex = 'male' | 'female' | 'other';

export interface FitnessProfile {
  goal: FitnessGoal;
  level: FitnessLevel;
  equipment: Equipment[];
  daysPerWeek: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  heightCm: number;
  weightKg: number;
  age: number;
  sex: Sex;
  injuries?: string[];
  activityMultiplier?: number; // Calculated from level + daysPerWeek
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  fitnessProfile?: FitnessProfile;
  hasCompletedOnboarding: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthState {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
}

export interface OnboardingFormData {
  // Step 1: Goals
  goal: FitnessGoal;
  // Step 2: Experience & Schedule
  level: FitnessLevel;
  daysPerWeek: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  // Step 3: Equipment
  equipment: Equipment[];
  // Step 4: Body Metrics
  heightCm: number;
  weightKg: number;
  age: number;
  sex: Sex;
  injuries: string;
}

export const GOAL_LABELS: Record<FitnessGoal, string> = {
  strength: 'Build Strength',
  hypertrophy: 'Build Muscle',
  'weight-loss': 'Lose Weight',
  endurance: 'Improve Endurance',
  mobility: 'Improve Mobility',
  'general-fitness': 'General Fitness',
};

export const GOAL_DESCRIPTIONS: Record<FitnessGoal, string> = {
  strength: 'Focus on heavy compounds, low reps, longer rest',
  hypertrophy: 'Moderate weight, higher volume, controlled tempo',
  'weight-loss': 'Circuit style, higher reps, minimal rest',
  endurance: 'High rep ranges, steady pace, shorter rest',
  mobility: 'Yoga/holds, full range of motion, daily practice',
  'general-fitness': 'Balanced mix of strength, cardio, mobility',
};

export const LEVEL_LABELS: Record<FitnessLevel, string> = {
  beginner: 'Beginner (0-1 year)',
  intermediate: 'Intermediate (1-3 years)',
  advanced: 'Advanced (3+ years)',
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  none: 'Bodyweight Only',
  dumbbells: 'Dumbbells',
  barbell: 'Barbell & Plates',
  kettlebell: 'Kettlebells',
  bands: 'Resistance Bands',
  'pullup-bar': 'Pull-up Bar',
  bench: 'Adjustable Bench',
  'cable-machine': 'Cable Machine',
};

export const EQUIPMENT_ICONS: Record<Equipment, string> = {
  none: '🏃',
  dumbbells: '🏋️',
  barbell: '🏋️‍♂️',
  kettlebell: '🏋️‍♀️',
  bands: '🔗',
  'pullup-bar': '🤸',
  bench: '🪑',
  'cable-machine': '⚙️',
};

export const DAYS_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;

export const SEX_OPTIONS: { value: Sex; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
];

export function calculateActivityMultiplier(level: FitnessLevel, daysPerWeek: number): number {
  const baseMultipliers: Record<FitnessLevel, number> = {
    beginner: 1.2,
    intermediate: 1.35,
    advanced: 1.5,
  };
  const dayFactor = Math.min(daysPerWeek / 7, 1);
  return baseMultipliers[level] * (0.7 + 0.3 * dayFactor);
}

export function calculateBMR(profile: FitnessProfile): number {
  // Mifflin-St Jeor Equation
  const { weightKg, heightCm, age, sex } = profile;
  let bmr = 10 * weightKg + 6.25 * heightCm - 5 * age;
  bmr += sex === 'male' ? 5 : -161;
  return Math.round(bmr);
}

export function calculateTDEE(profile: FitnessProfile): number {
  const bmr = calculateBMR(profile);
  const multiplier = profile.activityMultiplier ?? calculateActivityMultiplier(profile.level, profile.daysPerWeek);
  return Math.round(bmr * multiplier);
}

export function calculateNutritionTargets(profile: FitnessProfile) {
  const tdee = calculateTDEE(profile);
  const { goal, weightKg } = profile;

  let calorieAdjustment = 0;
  switch (goal) {
    case 'weight-loss':
      calorieAdjustment = -500;
      break;
    case 'hypertrophy':
    case 'strength':
      calorieAdjustment = 300;
      break;
    case 'endurance':
      calorieAdjustment = 200;
      break;
    default:
      calorieAdjustment = 0;
  }

  const targetCalories = Math.round(tdee + calorieAdjustment);

  // Protein: 1.6-2.2g/kg based on goal
  let proteinPerKg = 1.8;
  if (goal === 'hypertrophy' || goal === 'strength') proteinPerKg = 2.2;
  if (goal === 'weight-loss') proteinPerKg = 2.0;
  if (goal === 'endurance') proteinPerKg = 1.6;

  const protein = Math.round(weightKg * proteinPerKg);
  const fat = Math.round(weightKg * 0.9); // 0.8-1g/kg
  const proteinCals = protein * 4;
  const fatCals = fat * 9;
  const carbs = Math.round((targetCalories - proteinCals - fatCals) / 4);
  const fiber = Math.max(25, Math.round(targetCalories / 1000 * 14));

  return {
    calories: targetCalories,
    protein,
    carbs: Math.max(0, carbs),
    fat,
    fiber,
  };
}