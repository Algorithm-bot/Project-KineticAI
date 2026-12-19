import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DashboardData, DailyStats, WeeklyProgress, StreakData, WorkoutSummary, PlannedWorkout } from '@/types/dashboard';
import { useHistoryStore } from './historyStore';

interface DashboardState extends DashboardData {
  isLoading: boolean;
  lastUpdated: number | null;
  refreshDashboard: () => void;
  computeStats: () => void;
}

const STREAK_STORAGE_KEY = 'sahiform-streak';

function saveStreakData(data: StreakData) {
  localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(data));
}

function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

function getWeekStart(date: Date): string {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday as start
  d.setDate(diff);
  return formatDate(d);
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function calculateStreak(history: WorkoutSummary[]): StreakData {
  if (history.length === 0) return { currentStreak: 0, longestStreak: 0, lastWorkoutDate: null };

  const sorted = [...history].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const today = formatDate(new Date());
  const yesterday = formatDate(addDays(new Date(), -1));

  let currentStreak = 0;
  let longestStreak = 0;
  let tempStreak = 0;
  let lastWorkoutDate: string | null = sorted[0].date;
  let prevDate: string | null = null;

  // Check if worked out today or yesterday
  const hasWorkedOutToday = sorted.some(w => w.date === today);
  const hasWorkedOutYesterday = sorted.some(w => w.date === yesterday);

  // Build streak from most recent backwards
  for (const workout of sorted) {
    if (!prevDate) {
      tempStreak = 1;
    } else {
      const diff = (new Date(prevDate).getTime() - new Date(workout.date).getTime()) / (1000 * 60 * 60 * 24);
      if (diff === 1) {
        tempStreak++;
      } else if (diff > 1) {
        break;
      }
    }
    prevDate = workout.date;
  }

  currentStreak = hasWorkedOutToday || hasWorkedOutYesterday ? tempStreak : 0;

  // Calculate longest streak
  tempStreak = 0;
  prevDate = null;
  for (const workout of [...sorted].reverse()) {
    if (!prevDate) {
      tempStreak = 1;
    } else {
      const diff = (new Date(workout.date).getTime() - new Date(prevDate).getTime()) / (1000 * 60 * 60 * 24);
      if (diff === 1) {
        tempStreak++;
      } else {
        tempStreak = 1;
      }
    }
    longestStreak = Math.max(longestStreak, tempStreak);
    prevDate = workout.date;
  }

  return { currentStreak, longestStreak, lastWorkoutDate };
}

function aggregateDailyStats(history: WorkoutSummary[]): DailyStats[] {
  const dailyMap = new Map<string, DailyStats>();

  for (const workout of history) {
    const date = workout.date;
    const existing = dailyMap.get(date) || {
      date,
      caloriesBurned: 0,
      workoutDuration: 0,
      totalReps: 0,
      avgFormScore: 0,
      workoutsCompleted: 0,
    };

    existing.caloriesBurned += workout.estimatedCalories;
    existing.workoutDuration += workout.durationMinutes;
    existing.totalReps += workout.totalReps;
    existing.avgFormScore = (existing.avgFormScore * existing.workoutsCompleted + workout.avgFormScore) / (existing.workoutsCompleted + 1);
    existing.workoutsCompleted += 1;

    dailyMap.set(date, existing);
  }

  return Array.from(dailyMap.values()).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

function aggregateWeeklyProgress(dailyStats: DailyStats[]): WeeklyProgress[] {
  const weeklyMap = new Map<string, WeeklyProgress>();

  for (const day of dailyStats) {
    const weekStart = getWeekStart(new Date(day.date));
    const existing = weeklyMap.get(weekStart) || {
      weekStart,
      totalWorkouts: 0,
      totalDuration: 0,
      totalCalories: 0,
      avgFormScore: 0,
      streak: 0,
    };

    existing.totalWorkouts += day.workoutsCompleted;
    existing.totalDuration += day.workoutDuration;
    existing.totalCalories += day.caloriesBurned;
    existing.avgFormScore = (existing.avgFormScore * (existing.totalWorkouts - day.workoutsCompleted) + day.avgFormScore * day.workoutsCompleted) / existing.totalWorkouts;

    weeklyMap.set(weekStart, existing);
  }

  return Array.from(weeklyMap.values()).sort((a, b) => new Date(b.weekStart).getTime() - new Date(a.weekStart).getTime());
}

function getTodayWorkout(plan: PlannedWorkout | null): PlannedWorkout | null {
  if (!plan) return null;
  // This would come from planStore in Phase 5
  // For now, return null until plan is implemented
  return null;
}

export const useDashboardStore = create<DashboardState>()(
  persist(
    (set, get) => ({
      todayStats: null,
      weeklyProgress: [],
      streak: { currentStreak: 0, longestStreak: 0, lastWorkoutDate: null },
      recentWorkouts: [],
      todayWorkout: null,
      isLoading: false,
      lastUpdated: null,

      refreshDashboard: () => {
        get().computeStats();
      },

      computeStats: () => {
        set({ isLoading: true });

        try {
          const { sessionHistory } = useHistoryStore.getState();

          // Convert session history to workout summaries
          const workouts: WorkoutSummary[] = sessionHistory.map((s) => ({
            exerciseId: s.exerciseId,
            exerciseName: s.exerciseName,
            date: s.date,
            durationMinutes: Math.round(s.durationSeconds / 60),
            totalReps: s.totalReps,
            avgFormScore: s.avgFormScore,
            estimatedCalories: 0, // Will be calculated in Phase 4
            setsCompleted: 1, // Simplified for now
          }));

          // Calculate streak
          const streak = calculateStreak(workouts);
          saveStreakData(streak);

          // Aggregate daily stats
          const dailyStats = aggregateDailyStats(workouts);
          const today = formatDate(new Date());
          const todayStats = dailyStats.find((d) => d.date === today) || null;

          // Aggregate weekly progress
          const weeklyProgress = aggregateWeeklyProgress(dailyStats);

          // Get recent workouts (last 5)
          const recentWorkouts = workouts.slice(0, 5);

          set({
            todayStats,
            weeklyProgress,
            streak,
            recentWorkouts,
            todayWorkout: getTodayWorkout(null),
            isLoading: false,
            lastUpdated: Date.now(),
          });
        } catch (error) {
          console.error('Dashboard compute error:', error);
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'sahiform-dashboard',
      partialize: (state) => ({
        todayStats: state.todayStats,
        weeklyProgress: state.weeklyProgress,
        streak: state.streak,
        recentWorkouts: state.recentWorkouts,
        lastUpdated: state.lastUpdated,
      }),
    }
  )
);