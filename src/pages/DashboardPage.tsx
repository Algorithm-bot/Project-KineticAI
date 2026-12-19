import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useDashboardStore } from '@/stores/dashboardStore';
import { usePlanStore } from '@/stores/planStore';
import { useAuth } from '@/context/AuthProvider';
import { useNavigate } from 'react-router-dom';
import { StatsCards } from '@/components/dashboard/StatsCards';
import { WeeklyProgressChart, MetricSelector } from '@/components/dashboard/WeeklyProgressChart';
import { TodaysWorkout } from '@/components/dashboard/TodaysWorkout';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { QuickActions } from '@/components/dashboard/QuickActions';
import { Activity } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import type { PlannedWorkout, PlannedExercise } from '@/types/dashboard';

type MetricType = 'workouts' | 'duration' | 'calories' | 'formScore';

// Transform PlannedWorkout to match TodaysWorkout expected shape
function transformTodaysWorkout(workout: PlannedWorkout | null) {
  if (!workout) return null;
  return {
    exercises: workout.exercises.map((ex: PlannedExercise) => ({
      exerciseId: ex.exerciseId,
      sets: ex.sets,
      reps: String(ex.reps), // Convert number | string to string
      restSeconds: ex.restSeconds,
    })),
  };
}

// Transform WorkoutSummary from dashboard store to match RecentActivity expected shape
function transformRecentWorkouts(workouts: Array<{
  exerciseId: string;
  exerciseName: string;
  date: string;
  durationMinutes: number;
  totalReps: number;
  avgFormScore: number;
  estimatedCalories: number;
  setsCompleted: number;
}>) {
  return workouts.map((w, index) => ({
    id: `workout-${w.exerciseId}-${w.date}-${index}`,
    exerciseId: w.exerciseId,
    exerciseName: w.exerciseName,
    date: w.date,
    totalReps: w.totalReps,
    avgFormScore: w.avgFormScore,
    durationSeconds: w.durationMinutes * 60,
    caloriesBurned: w.estimatedCalories,
  }));
}

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const {
    todayStats,
    weeklyProgress,
    streak,
    recentWorkouts,
    todayWorkout: dashboardTodayWorkout,
    isLoading,
    computeStats,
    refreshDashboard,
    lastUpdated,
  } = useDashboardStore();

  const { todayWorkout: planTodayWorkout } = usePlanStore();
  const todayWorkout = transformTodaysWorkout(planTodayWorkout ?? dashboardTodayWorkout);

  const [selectedMetric, setSelectedMetric] = useState<MetricType>('workouts');

  const handleStartWorkout = () => {
    if (todayWorkout?.exercises[0]?.exerciseId) {
      navigate(`/session/${todayWorkout.exercises[0].exerciseId}`);
    } else {
      navigate('/home');
    }
  };

  useEffect(() => {
    computeStats();
  }, [computeStats]);

  const weeklyWorkouts = weeklyProgress[0]?.totalWorkouts ?? 0;

  const greeting = getGreeting();
  const userName = user?.displayName?.split(' ')[0] || 'there';

  // Transform weeklyProgress to match WeeklyProgressChart expected format
  const chartData = weeklyProgress.map((w) => ({
    date: w.weekStart,
    totalWorkouts: w.totalWorkouts,
    totalDuration: w.totalDuration,
    totalCalories: w.totalCalories,
    avgFormScore: w.avgFormScore,
  }));

  // Transform recent workouts for RecentActivity component
  const transformedRecentWorkouts = transformRecentWorkouts(recentWorkouts);

  return (
    <div className="page-container">
      {/* Header */}
      <header className="page-header">
        <div className="container-wide flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-display-sm text-foreground truncate">{greeting}, {userName}</h1>
            <p className="text-body-sm text-muted-foreground mt-1">
              {todayStats ? "Here's your progress today" : 'Start your first workout to see stats'}
            </p>
          </div>
          <button
            onClick={refreshDashboard}
            disabled={isLoading}
            className="btn-icon relative shrink-0"
            aria-label="Refresh dashboard"
          >
            <Activity className={cn('h-5 w-5', isLoading && 'animate-spin')} />
          </button>
        </div>
      </header>

      <main className="page-content">
        <div className="container-wide space-y-6">
          {/* Stats Cards */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <StatsCards
              todayStats={todayStats}
              streak={streak}
              weeklyWorkouts={weeklyWorkouts}
            />
          </motion.section>

          {/* Today's Workout + Quick Actions */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="grid gap-4 lg:grid-cols-[2fr_1fr]"
          >
            <TodaysWorkout workout={todayWorkout} />
            <QuickActions onStartWorkout={handleStartWorkout} hasWorkout={!!todayWorkout && todayWorkout.exercises.length > 0} />
          </motion.section>

          {/* Weekly Progress Chart */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 }}
            className="card overflow-hidden"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6">
              <h2 className="section-title shrink-0">Weekly Progress</h2>
              <div className="w-full sm:w-auto overflow-x-auto pb-1 -mx-1 px-1">
                <MetricSelector selectedMetric={selectedMetric} onChange={setSelectedMetric} />
              </div>
            </div>
            <WeeklyProgressChart
              weeklyProgress={chartData}
              metric={selectedMetric}
            />
          </motion.section>

          {/* Recent Activity + Streak */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24 }}
            className="grid gap-4 lg:grid-cols-[2fr_1fr]"
          >
            <RecentActivity workouts={transformedRecentWorkouts} limit={5} />
            <StreakCard streak={streak} />
          </motion.section>

          {/* Last updated */}
          {lastUpdated && (
            <p className="text-center text-caption text-muted-foreground/50">
              Updated {formatDistanceToNow(new Date(lastUpdated))}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function StreakCard({ streak }: { streak: { currentStreak: number; longestStreak: number; lastWorkoutDate: string | null } }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="card h-full"
    >
      <div className="flex items-center gap-2 mb-6">
        <div className="p-2 rounded-xl bg-accent-amber/10 text-accent-amber">
          <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        </div>
        <h3 className="section-title">Streak</h3>
      </div>

      <div className="space-y-5">
        <div className="text-center py-2">
          <p className="text-5xl font-bold tabular-nums text-accent-amber">{streak.currentStreak}</p>
          <p className="text-body-sm text-muted-foreground">Current Streak</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-xl bg-muted">
            <p className="text-2xl font-bold tabular-nums">{streak.longestStreak}</p>
            <p className="text-caption text-muted-foreground">Longest</p>
          </div>
          <div className="p-4 rounded-xl bg-muted">
            <p className="text-xl font-bold tabular-nums">{streak.lastWorkoutDate ? formatDistanceToNow(streak.lastWorkoutDate) : 'Never'}</p>
            <p className="text-caption text-muted-foreground">Last Workout</p>
          </div>
        </div>

        {streak.currentStreak > 0 && (
          <div className="pt-2 border-t border-border">
            <p className="text-body-sm text-muted-foreground text-center">
              Keep it up! {streak.currentStreak === 1 ? '1 day down' : `${streak.currentStreak} days in a row`}
            </p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function formatDistanceToNow(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return `${Math.floor(diffDays / 30)} months ago`;
}