import { useState, useMemo } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useNutritionStore } from '@/stores/nutritionStore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, AreaChart, Area,
  PieChart, Pie, Cell
} from 'recharts';
import {
  Calendar, Download, TrendingUp,
  Dumbbell, Flame, Clock, Target, RotateCcw, BarChart2, PieChart as PieChartIcon
} from 'lucide-react';
import { format, subDays, startOfWeek, parseISO, differenceInDays } from 'date-fns';
import { cn } from '@/lib/utils/cn';
import { AnimatedPage } from '@/components/layout/AnimatedPage';

const CHART_COLORS = ['#00E676', '#00B4D8', '#FFB800', '#FF6B4A', '#A855F7', '#EC4899', '#06B6D4'];

export function ProgressPage() {
  const user = useAuthStore((s) => s.user);
  const { sessionHistory } = useHistoryStore();
  const { getNutritionHistory } = useNutritionStore();

  const [dateRange, setDateRange] = useState<'week' | 'month' | 'quarter' | 'year' | 'all'>('month');
  const [selectedMetric, setSelectedMetric] = useState<'reps' | 'form' | 'duration' | 'calories' | 'protein' | 'volume'>('reps');
  const [exerciseFilter, setExerciseFilter] = useState<string>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  // Get unique exercises from history
  const exercises = useMemo(() =>
    ['all', ...new Set(sessionHistory.map(s => s.exerciseName))],
    [sessionHistory]
  );

  // Filter sessions based on date range and exercise filter
  const filteredSessions = useMemo(() => {
    let sessions = [...sessionHistory];

    const now = new Date();
    let startDate: Date;

    switch (dateRange) {
      case 'week':
        startDate = subDays(now, 7);
        break;
      case 'month':
        startDate = subDays(now, 30);
        break;
      case 'quarter':
        startDate = subDays(now, 90);
        break;
      case 'year':
        startDate = subDays(now, 365);
        break;
      case 'all':
      default:
        startDate = new Date(0);
        break;
    }

    if (customStartDate) startDate = parseISO(customStartDate);
    if (customEndDate) {
      const endDate = parseISO(customEndDate);
      sessions = sessions.filter(s => new Date(s.date) <= endDate);
    }

    sessions = sessions.filter(s => new Date(s.date) >= startDate);

    if (exerciseFilter !== 'all') {
      sessions = sessions.filter(s => s.exerciseName === exerciseFilter);
    }

    return sessions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [sessionHistory, dateRange, exerciseFilter, customStartDate, customEndDate]);

  // Nutrition history
  const nutritionHistory = useMemo(() => {
    const now = new Date();
    let startDate: Date;

    switch (dateRange) {
      case 'week':
        startDate = subDays(now, 7);
        break;
      case 'month':
        startDate = subDays(now, 30);
        break;
      case 'quarter':
        startDate = subDays(now, 90);
        break;
      case 'year':
        startDate = subDays(now, 365);
        break;
      case 'all':
      default:
        startDate = new Date(0);
        break;
    }

    return getNutritionHistory(
      startDate.toISOString().split('T')[0],
      now.toISOString().split('T')[0]
    );
  }, [getNutritionHistory, dateRange]);

  // Prepare chart data for sessions
  const sessionChartData = useMemo(() => {
    if (filteredSessions.length === 0) return [];

    const dailyMap = new Map<string, { reps: number; form: number; duration: number; calories: number; volume: number; count: number }>();

    filteredSessions.forEach(session => {
      const date = session.date.split('T')[0];
      const existing = dailyMap.get(date) || { reps: 0, form: 0, duration: 0, calories: 0, volume: 0, count: 0 };
      existing.reps += session.totalReps;
      existing.form += session.avgFormScore;
      existing.duration += session.durationSeconds;
      existing.calories += session.caloriesBurned || 0;
      existing.volume += session.totalReps * (session.avgFormScore / 100);
      existing.count += 1;
      dailyMap.set(date, existing);
    });

    return Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, data]) => ({
        date,
        label: format(parseISO(date), 'MMM d'),
        reps: data.reps,
        form: data.count > 0 ? Math.round(data.form / data.count) : 0,
        duration: Math.round(data.duration / 60),
        calories: data.calories,
        protein: 0,
        volume: Math.round(data.volume * 10) / 10,
      }));
  }, [filteredSessions]);

  // Prepare nutrition chart data
  const nutritionChartData = useMemo(() => {
    return nutritionHistory.map(day => ({
      date: day.date,
      label: format(parseISO(day.date), 'MMM d'),
      calories: day.calories,
      protein: day.protein,
      carbs: day.carbs,
      fat: day.fat,
      fiber: day.fiber,
    }));
  }, [nutritionHistory]);

  // Calculate summary stats
  const summaryStats = useMemo(() => {
    const totalSessions = filteredSessions.length;
    const totalReps = filteredSessions.reduce((sum, s) => sum + s.totalReps, 0);
    const avgForm = filteredSessions.length > 0
      ? Math.round(filteredSessions.reduce((sum, s) => sum + s.avgFormScore, 0) / filteredSessions.length)
      : 0;
    const totalDuration = filteredSessions.reduce((sum, s) => sum + s.durationSeconds, 0);
    const totalCalories = filteredSessions.reduce((sum, s) => sum + (s.caloriesBurned || 0), 0);
    const bestScore = filteredSessions.length > 0
      ? Math.max(...filteredSessions.map(s => s.bestRepScore))
      : 0;

    const thisWeek = filteredSessions.filter(s =>
      differenceInDays(new Date(), parseISO(s.date)) < 7
    );
    const lastWeek = filteredSessions.filter(s => {
      const diff = differenceInDays(new Date(), parseISO(s.date));
      return diff >= 7 && diff < 14;
    });

    const thisWeekSessions = thisWeek.length;
    const lastWeekSessions = lastWeek.length;
    const weeklyChange = lastWeekSessions > 0
      ? Math.round(((thisWeekSessions - lastWeekSessions) / lastWeekSessions) * 100)
      : (thisWeekSessions > 0 ? 100 : 0);

    return {
      totalSessions,
      totalReps,
      avgForm,
      totalDuration: Math.round(totalDuration / 60),
      totalCalories,
      bestScore,
      weeklyChange,
      thisWeekSessions,
      lastWeekSessions,
    };
  }, [filteredSessions]);

  // Exercise distribution for pie chart
  const exerciseDistribution = useMemo(() => {
    const dist = new Map<string, number>();
    filteredSessions.forEach(s => {
      dist.set(s.exerciseName, (dist.get(s.exerciseName) || 0) + 1);
    });
    return Array.from(dist.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filteredSessions]);

  // Weekly trend data
  const weeklyTrendData = useMemo(() => {
    const weeks = new Map<string, { sessions: number; reps: number; form: number }>();
    filteredSessions.forEach(s => {
      const date = parseISO(s.date);
      const weekStart = startOfWeek(date, { weekStartsOn: 1 });
      const weekKey = weekStart.toISOString().split('T')[0];
      const existing = weeks.get(weekKey) || { sessions: 0, reps: 0, form: 0 };
      existing.sessions += 1;
      existing.reps += s.totalReps;
      existing.form += s.avgFormScore;
      weeks.set(weekKey, existing);
    });

    return Array.from(weeks.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([week, data]) => ({
        week: format(parseISO(week), 'MMM d'),
        sessions: data.sessions,
        reps: data.reps,
        form: data.sessions > 0 ? Math.round(data.form / data.sessions) : 0,
      }));
  }, [filteredSessions]);

  // Form score distribution
  const formScoreDistribution = useMemo(() => {
    const ranges = [
      { range: '90-100', min: 90, max: 100, color: '#00E676' },
      { range: '70-89', min: 70, max: 89, color: '#00B4D8' },
      { range: '50-69', min: 50, max: 69, color: '#FFB800' },
      { range: '<50', min: 0, max: 49, color: '#FF6B4A' },
    ];

    return ranges.map(r => ({
      range: r.range,
      count: filteredSessions.filter(s => s.avgFormScore >= r.min && s.avgFormScore <= r.max).length,
      color: r.color,
    })).filter(r => r.count > 0);
  }, [filteredSessions]);

  const handleExportData = () => {
    const currentUser = useAuthStore.getState().user;
    const currentSessionHistory = useHistoryStore.getState().sessionHistory;
    const currentNutritionHistory = getNutritionHistory(
      subDays(new Date(), 30).toISOString().split('T')[0],
      new Date().toISOString().split('T')[0]
    );

    const now = new Date();

    let csv = 'KineticAI Progress Export\n';
    csv += `Generated: ${format(now, 'yyyy-MM-dd HH:mm')}\n`;
    csv += `User: ${currentUser?.displayName || 'Unknown'}\n\n`;

    csv += 'SESSIONS\n';
    csv += 'Date,Exercise,Reps,Avg Form %,Duration (min),Calories,Best Rep\n';
    currentSessionHistory.slice(0, 100).forEach(s => {
      csv += `${s.date.split('T')[0]},${s.exerciseName},${s.totalReps},${s.avgFormScore},${Math.round(s.durationSeconds/60)},${s.caloriesBurned || 0},${s.bestRepScore}\n`;
    });

    csv += '\nNUTRITION\n';
    csv += 'Date,Calories,Protein (g),Carbs (g),Fat (g),Fiber (g)\n';
    currentNutritionHistory.forEach(d => {
      csv += `${d.date},${d.calories},${d.protein},${d.carbs},${d.fat},${d.fiber}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kineticai-progress-${format(now, 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetFilters = () => {
    setDateRange('month');
    setExerciseFilter('all');
    setSelectedMetric('reps');
    setCustomStartDate('');
    setCustomEndDate('');
  };

  if (!user) {
    return (
      <AnimatedPage showNav={false} className="flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <Dumbbell className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-heading-lg text-foreground mb-2">Sign In to View Progress</h2>
            <p className="text-body-sm text-muted-foreground mb-6">
              Your workout history and progress charts will appear here after signing in.
            </p>
            <Button onClick={() => window.location.href = '/auth'} className="btn-primary-lg">
              Sign In
            </Button>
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
            <h1 className="text-display-md text-foreground">Progress & History</h1>
            <p className="text-body-sm text-muted-foreground mt-1">
              {summaryStats.totalSessions} sessions · {summaryStats.totalReps} total reps · {summaryStats.avgForm}% avg form
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={handleExportData}>
              <Download className="h-4 w-4" />
              Export Data
            </Button>
            <Button variant="secondary" onClick={handleResetFilters}>
              <RotateCcw className="h-4 w-4" />
              Reset Filters
            </Button>
          </div>
        </div>
      </header>

      <main className="page-content">
        <div className="container-wide space-y-6">
          {/* Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <Label htmlFor="date-range" className="text-body-sm font-medium">Time Range:</Label>
                  <Select value={dateRange} onValueChange={(v) => setDateRange(v as 'week' | 'month' | 'quarter' | 'year' | 'all')}>
                    <SelectTrigger id="date-range" className="w-40">
                      <SelectValue placeholder="Select range" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="week">Last 7 Days</SelectItem>
                      <SelectItem value="month">Last 30 Days</SelectItem>
                      <SelectItem value="quarter">Last 90 Days</SelectItem>
                      <SelectItem value="year">Last Year</SelectItem>
                      <SelectItem value="all">All Time</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2">
                  <Label htmlFor="exercise-filter" className="text-body-sm font-medium">Exercise:</Label>
                  <Select value={exerciseFilter} onValueChange={(v) => setExerciseFilter(v)}>
                    <SelectTrigger id="exercise-filter" className="w-48">
                      <SelectValue placeholder="All exercises" />
                    </SelectTrigger>
                    <SelectContent>
                      {exercises.map(ex => (
                        <SelectItem key={ex} value={ex}>
                          {ex === 'all' ? 'All Exercises' : ex}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2">
                  <Label htmlFor="metric" className="text-body-sm font-medium">Metric:</Label>
                  <Select value={selectedMetric} onValueChange={(v) => setSelectedMetric(v as 'reps' | 'form' | 'duration' | 'calories' | 'protein' | 'volume')}>
                    <SelectTrigger id="metric" className="w-40">
                      <SelectValue placeholder="Select metric" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="reps">Total Reps</SelectItem>
                      <SelectItem value="form">Avg Form Score</SelectItem>
                      <SelectItem value="duration">Duration (min)</SelectItem>
                      <SelectItem value="calories">Calories</SelectItem>
                      <SelectItem value="volume">Volume</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {dateRange === 'all' && (
                  <div className="flex items-center gap-2">
                    <Input
                      type="date"
                      value={customStartDate}
                      onChange={e => setCustomStartDate(e.target.value)}
                      placeholder="Start date"
                      className="w-40"
                    />
                    <span className="text-muted-foreground">to</span>
                    <Input
                      type="date"
                      value={customEndDate}
                      onChange={e => setCustomEndDate(e.target.value)}
                      placeholder="End date"
                      className="w-40"
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Summary Stats */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            <StatCard
              label="Sessions"
              value={summaryStats.totalSessions}
              icon={<Dumbbell className="h-4 w-4" />}
              trend={summaryStats.weeklyChange}
              trendLabel="vs last week"
            />
            <StatCard
              label="Total Reps"
              value={summaryStats.totalReps}
              icon={<Target className="h-4 w-4" />}
            />
            <StatCard
              label="Avg Form"
              value={`${summaryStats.avgForm}%`}
              icon={<TrendingUp className="h-4 w-4" />}
            />
            <StatCard
              label="Duration"
              value={`${summaryStats.totalDuration}min`}
              icon={<Clock className="h-4 w-4" />}
            />
            <StatCard
              label="Calories"
              value={summaryStats.totalCalories}
              icon={<Flame className="h-4 w-4" />}
            />
            <StatCard
              label="Best Score"
              value={summaryStats.bestScore}
              icon={<Target className="h-4 w-4" />}
            />
            <StatCard
              label="This Week"
              value={summaryStats.thisWeekSessions}
              icon={<Calendar className="h-4 w-4" />}
              subtitle={`${summaryStats.lastWeekSessions} last week`}
            />
          </div>

          {/* Charts */}
          <Tabs defaultValue="sessions" className="space-y-4">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="sessions" className="flex items-center justify-center gap-2">
                <BarChart2 className="h-4 w-4" />
                Sessions
              </TabsTrigger>
              <TabsTrigger value="nutrition" className="flex items-center justify-center gap-2">
                <Flame className="h-4 w-4" />
                Nutrition
              </TabsTrigger>
              <TabsTrigger value="distribution" className="flex items-center justify-center gap-2">
                <PieChartIcon className="h-4 w-4" />
                Distribution
              </TabsTrigger>
            </TabsList>

            <TabsContent value="sessions">
              <div className="grid gap-4 md:grid-cols-2">
                {/* Main Metric Chart */}
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      {getMetricLabel(selectedMetric)} Over Time
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64">
                      {sessionChartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={sessionChartData}>
                            <defs>
                              <linearGradient id={`color-${selectedMetric}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={getMetricColor(selectedMetric)} stopOpacity={0.3} />
                                <stop offset="95%" stopColor={getMetricColor(selectedMetric)} stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                            <XAxis dataKey="label" stroke="var(--color-text-muted)" fontSize={12} tickMargin={10} />
                            <YAxis stroke="var(--color-text-muted)" fontSize={12} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: 'var(--color-bg-elevated-2)',
                                border: '1px solid var(--color-border)',
                                borderRadius: '8px',
                              }}
                              formatter={(value: unknown) => [Number(value ?? 0), getMetricLabel(selectedMetric)]}
                            />
                            <Area
                              type="monotone"
                              dataKey={selectedMetric}
                              stroke={getMetricColor(selectedMetric)}
                              strokeWidth={2}
                              fillOpacity={1}
                              fill={`url(#color-${selectedMetric})`}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      ) : (
                        <EmptyChartMessage />
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Weekly Trend */}
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <BarChart2 className="h-4 w-4" />
                      Weekly Trend
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64">
                      {weeklyTrendData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={weeklyTrendData} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                            <XAxis type="number" stroke="var(--color-text-muted)" fontSize={12} />
                            <YAxis dataKey="week" type="category" stroke="var(--color-text-muted)" fontSize={12} width={80} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: 'var(--color-bg-elevated-2)',
                                border: '1px solid var(--color-border)',
                                borderRadius: '8px',
                              }}
                            />
                            <Bar dataKey="sessions" fill="#00B4D8" radius={[0, 4, 4, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <EmptyChartMessage />
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Form Score Trend */}
              {sessionChartData.length > 0 && (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      Form Score Trend
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-48">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={sessionChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                          <XAxis dataKey="label" stroke="var(--color-text-muted)" fontSize={12} tickMargin={10} />
                          <YAxis stroke="var(--color-text-muted)" fontSize={12} domain={[0, 100]} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'var(--color-bg-elevated-2)',
                              border: '1px solid var(--color-border)',
                              borderRadius: '8px',
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="form"
                            stroke="#00E676"
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 6 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="nutrition">
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Flame className="h-4 w-4" />
                      Daily Calories
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64">
                      {nutritionChartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={nutritionChartData} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                            <XAxis type="number" stroke="var(--color-text-muted)" fontSize={12} />
                            <YAxis dataKey="label" type="category" stroke="var(--color-text-muted)" fontSize={12} width={80} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: 'var(--color-bg-elevated-2)',
                                border: '1px solid var(--color-border)',
                                borderRadius: '8px',
                              }}
                            />
                            <Bar dataKey="calories" fill="#FFB800" radius={[0, 4, 4, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <EmptyChartMessage message="No nutrition data for this period" />
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Target className="h-4 w-4" />
                      Daily Protein
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64">
                      {nutritionChartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={nutritionChartData} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                            <XAxis type="number" stroke="var(--color-text-muted)" fontSize={12} />
                            <YAxis dataKey="label" type="category" stroke="var(--color-text-muted)" fontSize={12} width={80} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: 'var(--color-bg-elevated-2)',
                                border: '1px solid var(--color-border)',
                                borderRadius: '8px',
                              }}
                            />
                            <Bar dataKey="protein" fill="#FF6B4A" radius={[0, 4, 4, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <EmptyChartMessage message="No nutrition data for this period" />
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Dumbbell className="h-4 w-4" />
                      Macro Breakdown (Avg)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64">
                      {nutritionChartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={[
                                { name: 'Protein', value: Math.round(nutritionChartData.reduce((s, d) => s + d.protein, 0) / nutritionChartData.length) },
                                { name: 'Carbs', value: Math.round(nutritionChartData.reduce((s, d) => s + d.carbs, 0) / nutritionChartData.length) },
                                { name: 'Fat', value: Math.round(nutritionChartData.reduce((s, d) => s + d.fat, 0) / nutritionChartData.length) },
                              ]}
                              cx="50%"
                              cy="50%"
                              innerRadius={60}
                              outerRadius={100}
                              paddingAngle={2}
                              dataKey="value"
                              label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                              labelLine={false}
                            >
                              {['#FF6B4A', '#FFB800', '#00E676'].map((color, i) => (
                                <Cell key={`cell-${i}`} fill={color} />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{
                                backgroundColor: 'var(--color-bg-elevated-2)',
                                border: '1px solid var(--color-border)',
                                borderRadius: '8px',
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : (
                        <EmptyChartMessage message="No nutrition data for this period" />
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="distribution">
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <PieChartIcon className="h-4 w-4" />
                      Exercise Distribution
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64">
                      {exerciseDistribution.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={exerciseDistribution}
                              cx="50%"
                              cy="50%"
                              innerRadius={60}
                              outerRadius={100}
                              paddingAngle={3}
                              dataKey="value"
                              nameKey="name"
                              label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                              labelLine={false}
                            >
                              {exerciseDistribution.map((_, i) => (
                                <Cell key={`cell-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{
                                backgroundColor: 'var(--color-bg-elevated-2)',
                                border: '1px solid var(--color-border)',
                                borderRadius: '8px',
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : (
                        <EmptyChartMessage message="No sessions in this period" />
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Target className="h-4 w-4" />
                      Form Score Distribution
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64">
                      {filteredSessions.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={formScoreDistribution} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                            <XAxis type="number" stroke="var(--color-text-muted)" fontSize={12} />
                            <YAxis dataKey="range" type="category" stroke="var(--color-text-muted)" fontSize={12} width={80} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: 'var(--color-bg-elevated-2)',
                                border: '1px solid var(--color-border)',
                                borderRadius: '8px',
                              }}
                            />
                            <Bar dataKey="count" fill="#00E676" radius={[0, 4, 4, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <EmptyChartMessage message="No sessions in this period" />
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>

          {/* Recent Sessions Table */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Sessions</CardTitle>
            </CardHeader>
            <CardContent>
              {filteredSessions.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No sessions found for the selected filters.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-muted-foreground">
                        <th className="pb-2 pr-4">Date</th>
                        <th className="pb-2 pr-4">Exercise</th>
                        <th className="pb-2 pr-4">Reps</th>
                        <th className="pb-2 pr-4">Avg Form</th>
                        <th className="pb-2 pr-4">Duration</th>
                        <th className="pb-2 pr-4">Calories</th>
                        <th className="pb-2">Best Rep</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSessions
                        .slice()
                        .reverse()
                        .slice(0, 20)
                        .map((session) => (
                          <tr key={session.exerciseId + session.date} className="border-b border-border/50 last:border-0 hover:bg-muted/50">
                            <td className="py-2 pr-4">{format(parseISO(session.date), 'MMM d, yyyy')}</td>
                            <td className="py-2 pr-4 font-medium">{session.exerciseName}</td>
                            <td className="py-2 pr-4 font-mono tabular-nums">{session.totalReps}</td>
                            <td className="py-2 pr-4 font-bold text-primary">{session.avgFormScore}%</td>
                            <td className="py-2 pr-4 font-mono tabular-nums">{Math.round(session.durationSeconds / 60)}min</td>
                            <td className="py-2 pr-4 font-mono tabular-nums text-accent-coral">{session.caloriesBurned || 0}</td>
                            <td className="py-2 pr-4 font-bold tabular-nums">{session.bestRepScore}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </AnimatedPage>
  );
}

function StatCard({ label, value, icon, trend, trendLabel, subtitle }: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: number;
  trendLabel?: string;
  subtitle?: string;
}) {
  const trendColor = trend !== undefined && trend > 0 ? 'text-success' : trend !== undefined && trend < 0 ? 'text-error' : 'text-muted-foreground';
  const trendIcon = trend !== undefined && trend > 0 ? '↑' : trend !== undefined && trend < 0 ? '↓' : '';

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-muted rounded-xl">{icon}</div>
            <div>
              <p className="text-caption text-muted-foreground">{label}</p>
              <p className="font-display text-2xl font-bold tabular-nums">{value}</p>
              {subtitle && <p className="text-caption text-muted-foreground">{subtitle}</p>}
            </div>
          </div>
          {trend !== undefined && (
            <div className="text-right">
              <p className={cn('text-sm font-medium', trendColor)}>
                {trendIcon} {Math.abs(trend)}%
              </p>
              {trendLabel && <p className="text-caption text-muted-foreground">{trendLabel}</p>}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyChartMessage({ message = "No data available for this period" }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
      <BarChart2 className="h-12 w-12 mb-4 opacity-50" />
      <p className="text-center text-body-sm">{message}</p>
    </div>
  );
}

function getMetricLabel(metric: string): string {
  const labels: Record<string, string> = {
    reps: 'Total Reps',
    form: 'Avg Form Score',
    duration: 'Duration (min)',
    calories: 'Calories',
    volume: 'Volume',
  };
  return labels[metric] || metric;
}

function getMetricColor(metric: string): string {
  const colors: Record<string, string> = {
    reps: '#00B4D8',
    form: '#00E676',
    duration: '#FFB800',
    calories: '#FF6B4A',
    volume: '#A855F7',
  };
  return colors[metric] || '#00B4D8';
}