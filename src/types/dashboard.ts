export interface DailyStats {
  date: string; // YYYY-MM-DD
  caloriesBurned: number;
  workoutDuration: number; // minutes
  totalReps: number;
  avgFormScore: number;
  workoutsCompleted: number;
}

export interface WeeklyProgress {
  weekStart: string; // YYYY-MM-DD (Monday)
  totalWorkouts: number;
  totalDuration: number; // minutes
  totalCalories: number;
  avgFormScore: number;
  streak: number;
}

export interface StreakData {
  currentStreak: number;
  longestStreak: number;
  lastWorkoutDate: string | null; // YYYY-MM-DD
}

export interface WorkoutSummary {
  exerciseId: string;
  exerciseName: string;
  date: string;
  durationMinutes: number;
  totalReps: number;
  avgFormScore: number;
  estimatedCalories: number;
  setsCompleted: number;
}

export interface DashboardData {
  todayStats: DailyStats | null;
  weeklyProgress: WeeklyProgress[];
  streak: StreakData;
  recentWorkouts: WorkoutSummary[];
  todayWorkout: PlannedWorkout | null;
}

export interface PlannedWorkout {
  id: string;
  name: string;
  focus: string;
  estimatedDuration: number;
  exercises: PlannedExercise[];
}

export interface PlannedExercise {
  exerciseId: string;
  exerciseName: string;
  sets: number;
  reps: number | string;
  restSeconds: number;
  order: number;
  isSuperset?: boolean;
  supersetGroup?: string;
}

export interface ChartDataPoint {
  date: string;
  value: number;
  label?: string;
}

export interface WeeklyChartData {
  day: string;
  workouts: number;
  duration: number;
  calories: number;
  formScore: number;
}