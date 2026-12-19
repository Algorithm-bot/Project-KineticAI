import { motion } from 'framer-motion';
import { ChevronRight, Dumbbell, Timer, Target } from 'lucide-react';
import { getExerciseById } from '@/data/exercises';

interface TodaysWorkoutProps {
  workout: { exercises: Array<{ exerciseId: string; sets: number; reps: string; restSeconds: number }> } | null;
}

export function TodaysWorkout({ workout }: TodaysWorkoutProps) {
  if (!workout) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="card p-6 text-center"
      >
        <div className="p-3 rounded-2xl bg-muted mx-auto mb-4 w-fit">
          <Dumbbell className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        </div>
        <h3 className="section-title mb-1">No Workout Today</h3>
        <p className="text-body-sm text-muted-foreground mb-6">
          You don't have a scheduled workout. Start a freestyle session or check your plan.
        </p>
        <div className="flex gap-3 justify-center">
          <button className="btn-primary">
            <Dumbbell className="h-4 w-4" aria-hidden="true" />
            Browse Exercises
          </button>
          <button className="btn-secondary">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            View Plan
          </button>
        </div>
      </motion.div>
    );
  }

  const firstExercise = workout.exercises[0];
  const exercise = firstExercise ? getExerciseById(firstExercise.exerciseId) : null;
  const totalSets = workout.exercises.reduce((sum, ex) => sum + ex.sets, 0);
  const totalExercises = workout.exercises.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="card overflow-hidden"
    >
      <div className="p-6">
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-2 text-caption text-muted-foreground mb-2">
              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-medium">
                Today's Workout
              </span>
            </div>
            <h3 className="text-display-sm text-foreground">{exercise?.name || 'Workout'}</h3>
            <p className="text-body-sm text-muted-foreground mt-1">
              {totalExercises} exercise{totalExercises !== 1 ? 's' : ''} · {totalSets} sets
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-primary/10">
            <Dumbbell className="h-8 w-8 text-primary" aria-hidden="true" />
          </div>
        </div>

        <div className="space-y-3 mb-6">
          {workout.exercises.map((ex, i) => {
            const exConfig = getExerciseById(ex.exerciseId);
            return (
              <motion.div
                key={ex.exerciseId}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06 }}
                className="flex items-center gap-4 p-4 rounded-xl bg-muted/50 hover:bg-muted transition-colors"
              >
                <span className="text-2xl font-bold text-muted-foreground/30 w-8 text-center">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-foreground truncate">{exConfig?.name || ex.exerciseId}</p>
                  <p className="text-caption text-muted-foreground">
                    {ex.sets} × {ex.reps} · {ex.restSeconds}s rest
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              </motion.div>
            );
          })}
        </div>

        <div className="flex items-center gap-4 pt-4 border-t border-border">
          <div className="flex items-center gap-2 text-body-sm text-muted-foreground">
            <Timer className="h-4 w-4" aria-hidden="true" />
            <span>~{estimateDuration(workout)} min</span>
          </div>
          <div className="flex items-center gap-2 text-body-sm text-muted-foreground">
            <Target className="h-4 w-4" aria-hidden="true" />
            <span>{totalSets} sets</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function estimateDuration(workout: TodaysWorkoutProps['workout']): number {
  if (!workout) return 0;
  let total = 0;
  workout.exercises.forEach(ex => {
    const sets = ex.sets;
    const restTime = (ex.restSeconds || 90) * sets / 60;
    const workTime = sets * 0.5;
    total += restTime + workTime;
  });
  return Math.round(total);
}