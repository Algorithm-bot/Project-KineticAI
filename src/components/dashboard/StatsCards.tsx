import { motion } from 'framer-motion';
import { Flame, Trophy, Target, Clock } from 'lucide-react';
import type { DailyStats, StreakData } from '@/types/dashboard';
import { cn } from '@/lib/utils/cn';

interface StatsCardsProps {
  todayStats: DailyStats | null;
  streak: StreakData;
  weeklyWorkouts: number;
}

export function StatsCards({ todayStats, streak, weeklyWorkouts }: StatsCardsProps) {
  const stats = [
    {
      icon: Flame,
      iconColor: 'text-accent-coral',
      bgColor: 'bg-accent-coral/10 border-accent-coral/20',
      label: 'Calories Today',
      value: todayStats?.caloriesBurned ?? 0,
      unit: 'kcal',
      delay: 0,
    },
    {
      icon: Target,
      iconColor: 'text-primary',
      bgColor: 'bg-primary/10 border-primary/20',
      label: 'Workouts This Week',
      value: weeklyWorkouts,
      unit: 'sessions',
      delay: 0.06,
    },
    {
      icon: Trophy,
      iconColor: 'text-accent-amber',
      bgColor: 'bg-accent-amber/10 border-accent-amber/20',
      label: 'Current Streak',
      value: streak.currentStreak,
      unit: 'days',
      delay: 0.12,
    },
    {
      icon: Clock,
      iconColor: 'text-info',
      bgColor: 'bg-info/10 border-info/20',
      label: 'Active Time',
      value: todayStats?.workoutDuration ?? 0,
      unit: 'min',
      delay: 0.18,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {stats.map((stat) => (
        <motion.div
          key={stat.label}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: stat.delay, duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
        >
          <StatCard {...stat} />
        </motion.div>
      ))}
    </div>
  );
}

interface StatCardProps {
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  bgColor: string;
  label: string;
  value: number;
  unit: string;
  delay?: number;
}

function StatCard({ icon: Icon, iconColor, bgColor, label, value, unit }: StatCardProps) {
  return (
    <div className={cn('card card-hover p-4', bgColor)}>
      <div className="flex items-center justify-between mb-3">
        <div className={cn('p-2 rounded-xl', iconColor, bgColor.replace('border-', 'bg-').replace('/20', '/30'))}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
      <p className="text-3xl font-bold tabular-nums text-foreground">{value.toLocaleString()}</p>
      <p className="text-caption text-muted-foreground mt-1">{label}</p>
      <p className="text-caption text-muted-foreground/70">{unit}</p>
    </div>
  );
}