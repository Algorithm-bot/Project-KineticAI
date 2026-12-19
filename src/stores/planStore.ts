import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WeeklyPlan, DayPlan, ExercisePlan } from '@/lib/planner/workoutPlanner';
import type { PlannedWorkout } from '@/types/dashboard';

interface PlanState {
  // Progressive plan (multi-week)
  progressivePlan: WeeklyPlan[];
  currentWeek: number;
  totalWeeks: number;

  // Computed today's workout
  todayWorkout: PlannedWorkout | null;

  // Actions
  setPlan: (plan: WeeklyPlan[], currentWeek: number, totalWeeks: number) => void;
  getTodayWorkout: () => PlannedWorkout | null;
  clearPlan: () => void;
}

function dayPlanToPlannedWorkout(day: DayPlan): PlannedWorkout | null {
  if (day.isRestDay || day.exercises.length === 0) return null;

  return {
    id: `day-${day.dayOfWeek}`,
    name: `${day.label} - ${day.focus}`,
    focus: day.focus,
    estimatedDuration: day.estimatedDurationMinutes,
    exercises: day.exercises.map((ex: ExercisePlan, index) => ({
      exerciseId: ex.exerciseId,
      exerciseName: ex.exerciseName,
      sets: ex.sets,
      reps: ex.reps,
      restSeconds: ex.restSeconds,
      order: index,
      // ExercisePlan doesn't have isSuperset/supersetGroup yet
      isSuperset: false,
      supersetGroup: undefined,
    })),
  };
}

export const usePlanStore = create<PlanState>()(
  persist(
    (set, get) => ({
      progressivePlan: [],
      currentWeek: 1,
      totalWeeks: 4,
      todayWorkout: null,

      setPlan: (plan, currentWeek, totalWeeks) => {
        const todayWorkout = getTodayWorkoutFromPlan(plan, currentWeek);
        set({ progressivePlan: plan, currentWeek, totalWeeks, todayWorkout });
      },

      getTodayWorkout: () => {
        return get().todayWorkout;
      },

      clearPlan: () => {
        set({ progressivePlan: [], currentWeek: 1, totalWeeks: 4, todayWorkout: null });
      },
    }),
    {
      name: 'sahiform-plan',
      partialize: (state) => ({
        progressivePlan: state.progressivePlan,
        currentWeek: state.currentWeek,
        totalWeeks: state.totalWeeks,
      }),
    }
  )
);

// Helper to get today's workout from plan
function getTodayWorkoutFromPlan(plan: WeeklyPlan[], currentWeek: number): PlannedWorkout | null {
  if (!plan || plan.length === 0) return null;

  const weekPlan = plan[currentWeek - 1];
  if (!weekPlan) return null;

  const today = new Date().getDay(); // 0 = Sunday, 1 = Monday, etc.
  const dayIndex = today === 0 ? 6 : today - 1; // Convert to 0=Monday, 6=Sunday
  const dayPlan = weekPlan.days[dayIndex];

  return dayPlanToPlannedWorkout(dayPlan);
}