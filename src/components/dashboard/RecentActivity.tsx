import { motion } from 'framer-motion';
import { ChevronRight, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface WorkoutSummary {
  id: string;
  exerciseId: string;
  exerciseName: string;
  date: string;
  totalReps: number;
  avgFormScore: number;
  durationSeconds: number;
  caloriesBurned?: number;
}

interface RecentActivityProps {
  workouts: WorkoutSummary[];
  limit?: number;
}

export function RecentActivity({ workouts, limit = 5 }: RecentActivityProps) {
  const recentWorkouts = workouts.slice(0, limit);

  if (recentWorkouts.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="card p-6 text-center"
      >
        <div className="p-3 rounded-2xl bg-muted mx-auto mb-4 w-fit">
          <Clock className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        </div>
        <h3 className="section-title mb-1">No Recent Workouts</h3>
        <p className="text-body-sm text-muted-foreground">
          Complete your first session to see history here.
        </p>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="card overflow-hidden"
    >
      <div className="p-6 border-b border-border">
        <div className="flex items-center justify-between">
          <h3 className="section-title">Recent Activity</h3>
          <button className="btn-ghost-sm text-caption">
            View All
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="divide-y divide-border">
        {recentWorkouts.map((workout, i) => (
          <motion.div
            key={workout.id}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.05 }}
            className="p-4 hover:bg-muted/50 transition-colors"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="p-2 rounded-xl bg-muted">
                  <Clock className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-foreground truncate">{workout.exerciseName}</p>
                  <p className="text-caption text-muted-foreground flex items-center gap-2">
                    <span>{formatDistanceToNow(new Date(workout.date))}</span>
                    <span>·</span>
                    <span>{formatDuration(workout.durationSeconds)}</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-right ml-4">
                <div className="text-right">
                  <p className="font-semibold tabular-nums text-foreground">{workout.totalReps}</p>
                  <p className="text-caption text-muted-foreground">reps</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums text-primary">{workout.avgFormScore}%</p>
                  <p className="text-caption text-muted-foreground">avg form</p>
                </div>
                {workout.caloriesBurned && (
                  <div className="text-right">
                    <p className="font-semibold tabular-nums text-accent-coral">{workout.caloriesBurned}</p>
                    <p className="text-caption text-muted-foreground">kcal</p>
                  </div>
                )}
                <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}