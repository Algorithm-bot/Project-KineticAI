import { motion } from 'framer-motion';
import { useSessionStore } from '@/stores/sessionStore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { getScoreColor } from '@/lib/utils/formatters';
import { formatTime } from '@/lib/utils/formatters';
import { Activity, Target, Timer, TrendingUp, Circle, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

const MotionCard = motion.create(Card);

const severityStyles = {
  critical: { bg: 'bg-error/10', border: 'border-error/20', icon: 'text-error' },
  warning: { bg: 'bg-warning/10', border: 'border-warning/20', icon: 'text-warning' },
  info: { bg: 'bg-info/10', border: 'border-info/20', icon: 'text-info' },
};

export function MetricsPanel() {
  const repCount = useSessionStore((s) => s.repCount);
  const currentSet = useSessionStore((s) => s.currentSet);
  const targetReps = useSessionStore((s) => s.targetReps);
  const targetSets = useSessionStore((s) => s.targetSets);
  const currentFormScore = useSessionStore((s) => s.currentFormScore);
  const avgFormScore = useSessionStore((s) => s.avgFormScore);
  const elapsed = useSessionStore((s) => s.elapsed);
  const currentCue = useSessionStore((s) => s.currentCue);
  const status = useSessionStore((s) => s.status);

  const scoreColor = status === 'active' ? getScoreColor(currentFormScore) : 'text-muted-foreground';

  const cueStyle = currentCue ? severityStyles[currentCue.severity] : severityStyles.info;

  // Calculate reps in current set (1-based)
  const repsInCurrentSet = ((repCount - 1) % targetReps) + 1;
  const isSetComplete = repCount > 0 && repCount % targetReps === 0;
  const isSessionComplete = repCount >= targetReps * targetSets;

  return (
    <div className="flex h-full flex-col gap-3 p-4">
      {/* Sets & Reps Counter — large, visible from 2m away */}
      <Card className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent" />
        <CardHeader className="pb-2 relative z-10">
          <CardTitle className="flex items-center gap-2 text-caption text-muted-foreground">
            <Target className="h-4 w-4" />
            Set {currentSet} of {targetSets}
          </CardTitle>
        </CardHeader>
        <CardContent className="relative z-10">
          <div className="flex flex-col items-center">
            <p className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold tabular-nums text-foreground">
              {isSetComplete && !isSessionComplete
                ? (
                  <span className="relative">
                    {repsInCurrentSet}
                    <RotateCcw className="absolute -top-2 -right-2 h-4 w-4 sm:h-5 sm:w-5 text-primary/60 animate-spin" />
                  </span>
                )
                : repsInCurrentSet}
            </p>
            <div className="flex items-center gap-1 mt-1">
              <span className="text-body-sm text-muted-foreground">/ {targetReps} reps</span>
              {isSetComplete && !isSessionComplete && (
                <span className="text-caption font-medium text-primary animate-pulse">
                  Set complete — Rest
                </span>
              )}
              {isSessionComplete && (
                <span className="text-caption font-medium text-success animate-pulse">
                  All sets complete!
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Form Score */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-caption text-muted-foreground">
            <TrendingUp className="h-4 w-4" />
            Form Score
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline gap-2 mb-2">
            <p className={cn('font-display text-3xl sm:text-4xl font-bold tabular-nums', scoreColor)}>
              {status === 'active' ? currentFormScore : '--'}
            </p>
            <div className="flex items-center gap-1 text-caption text-muted-foreground">
              <Circle className={cn('h-2 w-2 rounded-full', status === 'active' ? scoreColor.replace('text-', 'bg-') : 'bg-muted-foreground')} />
              <span>{status === 'active' ? 'Live' : status}</span>
            </div>
          </div>
          <Progress value={status === 'active' ? currentFormScore : 0} className="h-2" />
          {avgFormScore > 0 && (
            <p className="mt-1 text-caption text-muted-foreground">
              Avg: {avgFormScore}/100
            </p>
          )}
        </CardContent>
      </Card>

      {/* Timer */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-caption text-muted-foreground">
            <Timer className="h-4 w-4" />
            Duration
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-foreground">
            {formatTime(elapsed)}
          </p>
        </CardContent>
      </Card>

      {/* Coaching Cue */}
      {currentCue && (
        <MotionCard className={cn(cueStyle.bg, cueStyle.border, 'border')}>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-caption text-muted-foreground">
              <Activity className={cn('h-4 w-4', cueStyle.icon)} />
              Coach
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-body font-medium text-foreground">{currentCue.message}</p>
          </CardContent>
        </MotionCard>
      )}

      {/* Status indicator */}
      {status === 'idle' && (
        <div className="mt-auto text-center">
          <Card variant="secondary" className="py-4">
            <CardContent className="pt-0">
              <p className="text-body-sm text-muted-foreground">Start camera to begin pose detection</p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}