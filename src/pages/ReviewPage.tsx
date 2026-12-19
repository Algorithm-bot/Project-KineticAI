import { useState, useMemo } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { getExerciseById } from '@/data/exercises';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { ChevronLeft, ChevronRight, Download, FileText, Clock, Dumbbell, Flame, CheckCircle, AlertCircle, Star, Zap, Trophy, TrendingUp, TrendingDown, Target, Calendar } from 'lucide-react';
import { format, addDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays, isSameDay, isWithinInterval } from 'date-fns';
import { cn } from '@/lib/utils/cn';
import { AnimatedPage } from '@/components/layout/AnimatedPage';
import { generateSessionPDF } from '@/lib/report/pdfGenerator';

type ViewMode = 'week' | 'month';
type SessionFilter = 'all' | 'completed' | 'incomplete';

interface SessionSummary {
  id: string;
  date: string;
  exerciseId: string;
  exerciseName: string;
  duration: number;
  setsCompleted: number;
  targetSets: number;
  avgFormScore: number;
  repsCompleted: number;
  targetReps: number;
  caloriesBurned: number;
  completed: boolean;
}

interface SessionRecord {
  exerciseId: string;
  exerciseName: string;
  date: string;
  totalReps: number;
  avgFormScore: number;
  bestRepScore: number;
  worstRepScore: number;
  durationSeconds: number;
  caloriesBurned?: number;
  fatigueDetected?: boolean;
  fatigueOnsetRep?: number | null;
  setsCompleted?: number;
}

function getSessionsForRange(sessions: SessionRecord[], start: Date, end: Date): SessionRecord[] {
  return sessions.filter((s) => {
    const sessionDate = new Date(s.date);
    return isWithinInterval(sessionDate, { start, end });
  });
}

function summarizeSessions(sessions: SessionRecord[]): SessionSummary[] {
  return sessions.map((s, index) => ({
    id: `${s.date}-${s.exerciseId}-${index}`,
    date: s.date,
    exerciseId: s.exerciseId,
    exerciseName: s.exerciseName,
    duration: s.durationSeconds || 0,
    setsCompleted: s.setsCompleted || 1,
    targetSets: s.setsCompleted || 1,
    avgFormScore: s.avgFormScore,
    repsCompleted: s.totalReps,
    targetReps: s.totalReps,
    caloriesBurned: s.caloriesBurned || Math.round(s.durationSeconds * 0.1 * (s.totalReps || 10)),
    completed: true,
  }));
}

export function ReviewPage() {
  const user = useAuthStore((s) => s.user);
  const { sessionHistory } = useHistoryStore();
  useSettingsStore(); // Keep for future settings access

  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [filter, setFilter] = useState<SessionFilter>('all');
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    return viewMode === 'week' ? startOfWeek(now, { weekStartsOn: 1 }) : startOfMonth(now);
  });
  const [selectedSession, setSelectedSession] = useState<SessionSummary | null>(null);
  const [showExportDialog, setShowExportDialog] = useState(false);

  const [rangeStart, rangeEnd] = useMemo(() => {
    if (viewMode === 'week') {
      return [startOfWeek(new Date(selectedDate), { weekStartsOn: 1 }), endOfWeek(new Date(selectedDate), { weekStartsOn: 1 })];
    }
    return [startOfMonth(new Date(selectedDate)), endOfMonth(new Date(selectedDate))];
  }, [viewMode, selectedDate]);

  const sessionsInRange = useMemo(
    () => getSessionsForRange(sessionHistory, rangeStart, rangeEnd),
    [sessionHistory, rangeStart, rangeEnd]
  );

  const summaries = useMemo(() => summarizeSessions(sessionsInRange), [sessionsInRange]);

  const filteredSummaries = useMemo(() => {
    switch (filter) {
      case 'completed':
        return summaries.filter((s) => s.completed);
      case 'incomplete':
        return summaries.filter((s) => !s.completed);
      default:
        return summaries;
    }
  }, [summaries, filter]);

  const weeklyStats = useMemo(() => {
    const totalSessions = summaries.length;
    const completedSessions = summaries.filter((s) => s.completed).length;
    const totalDuration = summaries.reduce((sum, s) => sum + s.duration, 0);
    const totalCalories = summaries.reduce((sum, s) => sum + s.caloriesBurned, 0);
    const avgFormScore = summaries.length > 0
      ? Math.round(summaries.reduce((sum, s) => sum + s.avgFormScore, 0) / summaries.length)
      : 0;
    const completionRate = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;

    return { totalSessions, completedSessions, totalDuration, totalCalories, avgFormScore, completionRate };
  }, [summaries]);

  const exerciseFrequency = useMemo(() => {
    const freq: Record<string, { name: string; count: number; totalDuration: number }> = {};
    summaries.forEach((s) => {
      if (!freq[s.exerciseId]) freq[s.exerciseId] = { name: s.exerciseName, count: 0, totalDuration: 0 };
      freq[s.exerciseId].count++;
      freq[s.exerciseId].totalDuration += s.duration;
    });
    return Object.entries(freq)
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => b.count - a.count);
  }, [summaries]);

  const handleDateChange = (delta: number) => {
    const newDate = viewMode === 'week'
      ? addDays(selectedDate, delta * 7)
      : addDays(selectedDate, delta * 30);
    setSelectedDate(newDate);
  };

  const handleViewSession = (session: SessionSummary) => {
    setSelectedSession(session);
  };

  const handleExportPDF = async (session: SessionSummary) => {
    const exercise = getExerciseById(session.exerciseId);
    if (!exercise) return;

    await generateSessionPDF({
      exercise,
      repLog: [],
      totalSets: session.setsCompleted,
      durationSeconds: session.duration,
      avgFormScore: session.avgFormScore,
      bestRepScore: session.avgFormScore,
      worstRepScore: session.avgFormScore,
      caloriesBurned: session.caloriesBurned,
      fatigueOnset: null,
      aiCoaching: null,
    });
    setShowExportDialog(false);
  };

  if (!user) {
    return (
      <AnimatedPage showNav={false} className="flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <Dumbbell className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-heading-lg text-foreground mb-2">Sign In Required</h2>
            <p className="text-body-sm text-muted-foreground mb-6">Please sign in to view your session history.</p>
            <Button onClick={() => window.location.href = '/auth'} className="btn-primary-lg">Sign In</Button>
          </CardContent>
        </Card>
      </AnimatedPage>
    );
  }

  return (
    <AnimatedPage showNav={false}>
      <header className="page-header">
        <div className="container-wide flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-display-md text-foreground">Review</h1>
            <p className="text-body-sm text-muted-foreground mt-1">
              {viewMode === 'week'
                ? `${format(rangeStart, 'MMM d')} - ${format(rangeEnd, 'MMM d, yyyy')}`
                : format(rangeStart, 'MMMM yyyy')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => handleDateChange(-1)} className="btn-icon">
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button
              variant={viewMode === 'week' ? 'primary' : 'secondary'}
              onClick={() => setViewMode('week')}
              className="hidden sm:inline-flex"
            >
              Week
            </Button>
            <Button
              variant={viewMode === 'month' ? 'primary' : 'secondary'}
              onClick={() => setViewMode('month')}
              className="hidden sm:inline-flex"
            >
              Month
            </Button>
            <Button variant="secondary" onClick={() => handleDateChange(1)} className="btn-icon">
              <ChevronRight className="h-5 w-5" />
            </Button>
            <Button variant="secondary" onClick={() => setShowExportDialog(true)}>
              <Download className="h-4 w-4 mr-2" /> Export
            </Button>
          </div>
        </div>

        {/* Mobile view toggle */}
        <div className="sm:hidden flex items-center justify-between mt-4 pt-4 border-t border-border">
          <div className="flex gap-1" role="tablist">
            <Button
              variant={viewMode === 'week' ? 'primary' : 'secondary'}
              onClick={() => setViewMode('week')}
              className="flex-1"
              role="tab"
              aria-selected={viewMode === 'week'}
            >
              Week
            </Button>
            <Button
              variant={viewMode === 'month' ? 'primary' : 'secondary'}
              onClick={() => setViewMode('month')}
              className="flex-1"
              role="tab"
              aria-selected={viewMode === 'month'}
            >
              Month
            </Button>
          </div>
        </div>
      </header>

      <main className="page-content">
        <div className="container-wide space-y-6">
          {/* Stats Overview */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard
              label="Sessions"
              value={weeklyStats.totalSessions}
              icon={<Dumbbell className="h-5 w-5" />}
              trend={weeklyStats.totalSessions > 0 ? 'up' : 'neutral'}
            />
            <StatCard
              label="Completed"
              value={weeklyStats.completedSessions}
              icon={<CheckCircle className="h-5 w-5" />}
              color="success"
            />
            <StatCard
              label="Completion"
              value={`${weeklyStats.completionRate}%`}
              icon={<Target className="h-5 w-5" />}
              color="warning"
            />
            <StatCard
              label="Duration"
              value={`${Math.round(weeklyStats.totalDuration / 60)} min`}
              icon={<Clock className="h-5 w-5" />}
              color="info"
            />
            <StatCard
              label="Calories"
              value={weeklyStats.totalCalories}
              icon={<Flame className="h-5 w-5" />}
              color="error"
            />
            <StatCard
              label="Avg Form"
              value={`${weeklyStats.avgFormScore}%`}
              icon={<Star className="h-5 w-5" />}
              color="accent-amber"
            />
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <Tabs defaultValue="all" value={filter} onValueChange={(v: string) => setFilter(v as SessionFilter)} className="flex-1">
              <TabsList className="flex gap-1">
                <TabsTrigger value="all" className="px-3 py-1.5 text-caption">All</TabsTrigger>
                <TabsTrigger value="completed" className="px-3 py-1.5 text-caption">Completed</TabsTrigger>
                <TabsTrigger value="incomplete" className="px-3 py-1.5 text-caption">Incomplete</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex items-center gap-2 ml-auto">
              <Button variant="secondary" size="sm" className="hidden sm:flex">
                <Calendar className="h-4 w-4 mr-1" />
                {viewMode === 'week' ? 'This Week' : 'This Month'}
              </Button>
            </div>
          </div>

          {/* Sessions List */}
          <Card>
            <CardContent className="p-0">
              {filteredSummaries.length === 0 ? (
                <div className="p-12 text-center">
                  <Dumbbell className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
                  <h3 className="text-heading-md text-foreground mb-2">No sessions found</h3>
                  <p className="text-body-sm text-muted-foreground">
                    {filter === 'all'
                      ? `Start a workout to see it here`
                      : `No ${filter} sessions in this period`}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {filteredSummaries.map((session) => (
                    <SessionRow key={session.id} session={session} onClick={() => handleViewSession(session)} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Exercise Frequency */}
          {exerciseFrequency.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  Exercise Frequency
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {exerciseFrequency.slice(0, 5).map((ex, index) => (
                    <ExerciseFrequencyRow key={ex.id} exercise={ex} rank={index + 1} />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Consistency Calendar */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Activity Calendar
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityCalendar sessions={sessionHistory} />
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Session Detail Dialog */}
      <Dialog open={!!selectedSession} onOpenChange={(open) => !open && setSelectedSession(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh]">
          <DialogHeader>
            <DialogTitle>{selectedSession?.exerciseName}</DialogTitle>
          </DialogHeader>
          {selectedSession && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-muted">
                  <p className="text-caption text-muted-foreground">Date</p>
                  <p className="font-medium">{format(new Date(selectedSession.date), 'MMM d, yyyy')}</p>
                </div>
                <div className="p-4 rounded-2xl bg-muted">
                  <p className="text-caption text-muted-foreground">Duration</p>
                  <p className="font-medium">{Math.round(selectedSession.duration / 60)} min {selectedSession.duration % 60}s</p>
                </div>
                <div className="p-4 rounded-2xl bg-muted">
                  <p className="text-caption text-muted-foreground">Sets</p>
                  <p className="font-medium">{selectedSession.setsCompleted} / {selectedSession.targetSets}</p>
                </div>
                <div className="p-4 rounded-2xl bg-muted">
                  <p className="text-caption text-muted-foreground">Reps</p>
                  <p className="font-medium">{selectedSession.repsCompleted} / {selectedSession.targetReps}</p>
                </div>
                <div className="p-4 rounded-2xl bg-muted">
                  <p className="text-caption text-muted-foreground">Avg Form Score</p>
                  <p className="font-medium text-accent-coral">{selectedSession.avgFormScore}%</p>
                </div>
                <div className="p-4 rounded-2xl bg-muted">
                  <p className="text-caption text-muted-foreground">Calories</p>
                  <p className="font-medium text-error">{selectedSession.caloriesBurned} kcal</p>
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-caption text-muted-foreground">Form Progress</span>
                  <span className="text-caption font-medium">{selectedSession.avgFormScore}%</span>
                </div>
                <Progress value={selectedSession.avgFormScore} className="h-3" />
              </div>

              <div className="flex gap-2 pt-2">
                <Button variant="secondary" className="flex-1" onClick={() => setSelectedSession(null)}>
                  Close
                </Button>
                <Button className="flex-1" onClick={() => handleExportPDF(selectedSession)}>
                  <FileText className="h-4 w-4 mr-2" /> PDF Report
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Export Dialog */}
      <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Export Data</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-body-sm text-muted-foreground">Export your session history as a PDF report.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => { /* implement */ }}>
                <Download className="h-4 w-4 mr-2" /> This Period
              </Button>
              <Button variant="secondary" onClick={() => { /* implement */ }}>
                <Download className="h-4 w-4 mr-2" /> All Time
              </Button>
            </div>
            <Button variant="ghost" className="w-full" onClick={() => setShowExportDialog(false)}>Cancel</Button>
          </div>
        </DialogContent>
      </Dialog>
    </AnimatedPage>
  );
}

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color?: string;
  trend?: 'up' | 'down' | 'neutral';
}

function StatCard({ label, value, icon, color = 'primary', trend = 'neutral' }: StatCardProps) {
  const colorMap: Record<string, { icon: string; bg: string; border: string }> = {
    primary: { icon: 'text-primary', bg: 'bg-primary/10', border: 'border-primary/20' },
    success: { icon: 'text-success', bg: 'bg-success/10', border: 'border-success/20' },
    warning: { icon: 'text-warning', bg: 'bg-warning/10', border: 'border-warning/20' },
    error: { icon: 'text-error', bg: 'bg-error/10', border: 'border-error/20' },
    info: { icon: 'text-info', bg: 'bg-info/10', border: 'border-info/20' },
    'accent-amber': { icon: 'text-accent-amber', bg: 'bg-accent-amber/10', border: 'border-accent-amber/20' },
    'accent-coral': { icon: 'text-accent-coral', bg: 'bg-accent-coral/10', border: 'border-accent-coral/20' },
  };

  const colors = colorMap[color] || colorMap['primary'];

  const trendIcons = {
    up: <TrendingUp className="h-3 w-3 text-success" />,
    down: <TrendingDown className="h-3 w-3 text-error" />,
    neutral: <span className="w-3" />,
  };

  return (
    <Card className={`${colors.bg} ${colors.border} border`}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className={colors.icon}>{icon}</div>
          {trend !== 'neutral' && trendIcons[trend]}
        </div>
        <p className="font-display text-xl font-bold tabular-nums text-foreground mt-2">{value}</p>
        <p className="text-caption text-muted-foreground">{label}</p>
      </CardContent>
    </Card>
  );
}

function SessionRow({ session, onClick }: { session: SessionSummary; onClick: () => void }) {
  const formScoreColor = session.avgFormScore >= 80 ? 'success' : session.avgFormScore >= 60 ? 'warning' : 'error';

  return (
    <button
      onClick={onClick}
      className="w-full p-4 hover:bg-muted/50 transition-colors text-left flex items-center justify-between gap-4"
    >
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <div className="p-2 rounded-xl bg-muted">
          <Dumbbell className="h-5 w-5 text-muted-foreground" />
        </div>
        <div className="min-w-0">
          <p className="font-medium text-foreground truncate">{session.exerciseName}</p>
          <p className="text-caption text-muted-foreground flex items-center gap-2">
            <span>{format(new Date(session.date), 'MMM d, yyyy')}</span>
            <span>·</span>
            <span>{Math.round(session.duration / 60)} min</span>
            <span>·</span>
            <span className={cn('font-medium', formScoreColor === 'success' && 'text-success', formScoreColor === 'warning' && 'text-warning', formScoreColor === 'error' && 'text-error')}>
              {session.avgFormScore}% form
            </span>
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3 ml-4 shrink-0">
        <div className="text-right hidden sm:block">
          <p className="font-mono font-bold text-foreground">{session.setsCompleted}/{session.targetSets}</p>
          <p className="text-caption text-muted-foreground">sets</p>
        </div>
        <div className="w-2 h-2 rounded-full bg-muted" />
        {session.completed ? (
          <CheckCircle className="h-5 w-5 text-success" />
        ) : (
          <AlertCircle className="h-5 w-5 text-warning" />
        )}
      </div>
    </button>
  );
}

function ExerciseFrequencyRow({ exercise, rank }: { exercise: { id: string; name: string; count: number; totalDuration: number }; rank: number }) {
  const medalColors = ['accent-amber', 'primary', 'accent-coral'];
  const medalColor = rank <= 3 ? medalColors[rank - 1] : 'muted-foreground';

  return (
    <div className="flex items-center gap-4 p-3 rounded-xl bg-muted/50">
      <div className="flex items-center justify-center w-8 h-8 rounded-full text-caption font-bold" style={{ color: `var(--color-${medalColor})` }}>
        {rank <= 3 ? (
          rank === 1 ? <Trophy className="h-4 w-4" /> : rank === 2 ? <Zap className="h-4 w-4" /> : <Star className="h-4 w-4" />
        ) : (
          <span className="text-muted-foreground">#{rank}</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground truncate">{exercise.name}</p>
        <p className="text-caption text-muted-foreground">
          {exercise.count} session{exercise.count !== 1 ? 's' : ''} · {Math.round(exercise.totalDuration / 60)} min total
        </p>
      </div>
      <div className="text-right">
        <p className="font-mono font-bold text-foreground">{exercise.count}</p>
        <p className="text-caption text-muted-foreground">times</p>
      </div>
    </div>
  );
}

function ActivityCalendar({ sessions }: { sessions: SessionRecord[] }) {
  const sessionDates = useMemo(() => {
    const dates = new Set<string>();
    sessions.forEach((s) => {
      dates.add(s.date);
    });
    return dates;
  }, [sessions]);

  const today = new Date();
  const startDate = startOfMonth(subDays(today, 180)); // 6 months back
  const weeks = [];

  let currentWeekStart = startOfWeek(startDate, { weekStartsOn: 1 });
  while (currentWeekStart <= today) {
    const week: (Date | null)[] = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(currentWeekStart, i);
      if (day <= today) week.push(day);
      else week.push(null);
    }
    weeks.push(week);
    currentWeekStart = addDays(currentWeekStart, 7);
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse" role="grid">
        <thead>
          <tr>
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
              <th key={day} className="text-caption text-muted-foreground text-center py-1">{day}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, weekIndex) => (
            <tr key={weekIndex}>
              {week.map((day, dayIndex) => (
                <td key={dayIndex} className="text-center py-1">
                  {day ? (
                    <button
                      className={cn(
                        'w-8 h-8 rounded-xl mx-auto transition-colors',
                        sessionDates.has(format(day, 'yyyy-MM-dd'))
                          ? 'bg-accent-coral text-foreground font-medium'
                          : isSameDay(day, today)
                          ? 'bg-primary/10 text-primary font-medium ring-2 ring-primary/20'
                          : 'text-muted-foreground hover:bg-muted'
                      )}
                      disabled={day > today}
                    >
                      {format(day, 'd')}
                    </button>
                  ) : (
                    <div className="w-8 h-8" />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}