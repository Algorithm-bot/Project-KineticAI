import { useState, useEffect } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { usePlanStore } from '@/stores/planStore';
import { generateProgressivePlan } from '@/lib/planner/workoutPlanner';
import type { WeeklyPlan, DayPlan, ExercisePlan } from '@/lib/planner/workoutPlanner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calendar, ChevronLeft, ChevronRight, Download, RefreshCw, Dumbbell, Timer, Target, Plus, Trash2, Edit2, Save, X } from 'lucide-react';
import { AnimatedPage } from '@/components/layout/AnimatedPage';

export function PlanPage() {
  const user = useAuthStore((s) => s.user);
  const { setPlan, progressivePlan: storedPlan } = usePlanStore();
  const [currentWeek, setCurrentWeek] = useState(1);
  const [totalWeeks, setTotalWeeks] = useState(4);
  const [progressivePlan, setProgressivePlan] = useState<WeeklyPlan[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedPlan, setEditedPlan] = useState<WeeklyPlan[]>([]);

  useEffect(() => {
    if (user?.fitnessProfile) {
      setIsGenerating(true);
      const plan = generateProgressivePlan(user.fitnessProfile, totalWeeks);
      setProgressivePlan(plan);
      setEditedPlan(plan.map(w => ({ ...w, days: w.days.map(d => ({ ...d, exercises: [...d.exercises] })) })));
      setPlan(plan, currentWeek, totalWeeks);
      setIsGenerating(false);
    }
  }, [user?.fitnessProfile, totalWeeks, currentWeek, setPlan]);

  useEffect(() => {
    if (storedPlan.length > 0 && progressivePlan.length === 0) {
      setProgressivePlan(storedPlan);
      setEditedPlan(storedPlan.map(w => ({ ...w, days: w.days.map(d => ({ ...d, exercises: [...d.exercises] })) })));
    }
  }, [storedPlan, progressivePlan.length]);

  const currentPlan = progressivePlan[currentWeek - 1];
  const trainingDaysThisWeek = currentPlan?.days.filter((d) => !d.isRestDay).length ?? 0;
  const totalExercisesThisWeek = currentPlan?.days.reduce((sum, d) => sum + d.exercises.length, 0) ?? 0;
  const totalDurationThisWeek = currentPlan?.days.reduce((sum, d) => sum + d.estimatedDurationMinutes, 0) ?? 0;

  const handlePrevWeek = () => setCurrentWeek((w) => Math.max(1, w - 1));
  const handleNextWeek = () => setCurrentWeek((w) => Math.min(totalWeeks, w + 1));

  const handleRegenerate = () => {
    if (user?.fitnessProfile) {
      setIsGenerating(true);
      const plan = generateProgressivePlan(user.fitnessProfile, totalWeeks);
      setProgressivePlan(plan);
      setEditedPlan(plan.map(w => ({ ...w, days: w.days.map(d => ({ ...d, exercises: [...d.exercises] })) })));
      setPlan(plan, currentWeek, totalWeeks);
      setIsGenerating(false);
      setIsEditing(false);
    }
  };

  const handleSaveEdits = () => {
    if (user?.fitnessProfile) {
      const updatedPlan = editedPlan.map(week => ({
        ...week,
        days: week.days.map(day => {
          if (day.isRestDay) return day;
          const estimatedDurationMinutes = day.exercises.reduce((sum, ex) => {
            const sets = ex.sets || 3;
            const restTime = (ex.restSeconds || 90) * sets / 60;
            const workTime = sets * 0.5;
            return sum + restTime + workTime;
          }, 0);
          return { ...day, estimatedDurationMinutes: Math.round(estimatedDurationMinutes) };
        })
      }));
      setProgressivePlan(updatedPlan);
      setPlan(updatedPlan, currentWeek, totalWeeks);
      setIsEditing(false);
    }
  };

  const handleCancelEdits = () => {
    setEditedPlan(progressivePlan.map(w => ({ ...w, days: w.days.map(d => ({ ...d, exercises: [...d.exercises] })) })));
    setIsEditing(false);
  };

  const updateExercise = (weekIndex: number, dayIndex: number, exerciseIndex: number, updates: Partial<ExercisePlan>) => {
    setEditedPlan(prev => prev.map((week, wi) =>
      wi === weekIndex
        ? { ...week, days: week.days.map((day, di) =>
            di === dayIndex
              ? { ...day, exercises: day.exercises.map((ex, ei) =>
                  ei === exerciseIndex ? { ...ex, ...updates } : ex
                )}
              : day
          )}
        : week
    ));
  };

  const addExercise = (weekIndex: number, dayIndex: number) => {
    const newExercise: ExercisePlan = {
      exerciseId: '',
      exerciseName: 'New Exercise',
      sets: 3,
      reps: '8-12',
      restSeconds: 90,
      rpe: 8,
      notes: '',
    };
    setEditedPlan(prev => prev.map((week, wi) =>
      wi === weekIndex
        ? { ...week, days: week.days.map((day, di) =>
            di === dayIndex
              ? { ...day, exercises: [...day.exercises, newExercise], isRestDay: false }
              : day
          )}
        : week
    ));
  };

  const removeExercise = (weekIndex: number, dayIndex: number, exerciseIndex: number) => {
    setEditedPlan(prev => prev.map((week, wi) =>
      wi === weekIndex
        ? { ...week, days: week.days.map((day, di) =>
            di === dayIndex
              ? { ...day, exercises: day.exercises.filter((_, ei) => ei !== exerciseIndex) }
              : day
          )}
        : week
    ));
  };

  const toggleRestDay = (weekIndex: number, dayIndex: number) => {
    setEditedPlan(prev => prev.map((week, wi) =>
      wi === weekIndex
        ? { ...week, days: week.days.map((day, di) =>
            di === dayIndex ? { ...day, isRestDay: !day.isRestDay } : day
          )}
        : week
    ));
  };

  const handleDownloadPlan = () => {
    if (!currentPlan) return;
    const text = formatPlanForExport(progressivePlan);
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kineticai-plan-week-${currentWeek}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!user?.fitnessProfile) {
    return (
      <AnimatedPage showNav={false} className="flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <Dumbbell className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-heading-lg text-foreground mb-2">Complete Onboarding First</h2>
            <p className="text-body-sm text-muted-foreground mb-6">
              The workout planner needs your fitness profile to generate a personalized plan.
            </p>
            <Button onClick={() => window.location.href = '/onboarding'} className="btn-primary-lg">
              Go to Onboarding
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
            <h1 className="text-display-md text-foreground">Workout Planner</h1>
            <p className="text-body-sm text-muted-foreground mt-1">
              {trainingDaysThisWeek} training days · {totalExercisesThisWeek} exercises · {totalDurationThisWeek}min/week
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={handleDownloadPlan} disabled={!currentPlan}>
              <Download className="h-4 w-4" />
              Export Week
            </Button>
            <Button variant="secondary" onClick={handleRegenerate} disabled={isGenerating}>
              <RefreshCw className={`h-4 w-4 ${isGenerating ? 'animate-spin' : ''}`} />
              Regenerate
            </Button>
            {!isEditing ? (
              <Button onClick={() => setIsEditing(true)}>
                <Edit2 className="h-4 w-4" />
                Edit Plan
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={handleCancelEdits}>
                  <X className="h-4 w-4" />
                  Cancel
                </Button>
                <Button onClick={handleSaveEdits}>
                  <Save className="h-4 w-4" />
                  Save
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="page-content">
        <div className="container-wide space-y-6">
          {/* Week Navigation */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-4">
                  <Button variant="ghost" size="icon" onClick={handlePrevWeek} disabled={currentWeek === 1} className="btn-icon">
                    <ChevronLeft className="h-5 w-5" />
                  </Button>
                  <div className="text-center">
                    <p className="text-caption text-muted-foreground">Week {currentWeek} of {totalWeeks}</p>
                    <p className="text-heading-xl text-foreground">Phase {getPhaseName(currentWeek)}</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={handleNextWeek} disabled={currentWeek === totalWeeks} className="btn-icon">
                    <ChevronRight className="h-5 w-5" />
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-body-sm text-muted-foreground">Program Length:</Label>
                  <select
                    value={totalWeeks}
                    onChange={(e) => setTotalWeeks(Number(e.target.value))}
                    className="input w-auto px-3 py-2 text-sm"
                  >
                    <option value={2}>2 Weeks</option>
                    <option value={4}>4 Weeks</option>
                    <option value={6}>6 Weeks</option>
                    <option value={8}>8 Weeks</option>
                    <option value={12}>12 Weeks</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Weekly Plan */}
          {currentPlan && (
            <div className="space-y-4">
              {currentPlan.days.map((day, dayIndex) => (
                <DayPlanCard
                  key={day.dayOfWeek}
                  day={day}
                  dayIndex={dayIndex}
                  weekIndex={currentWeek - 1}
                  isEditing={isEditing}
                  editedPlan={editedPlan}
                  onUpdateExercise={updateExercise}
                  onAddExercise={addExercise}
                  onRemoveExercise={removeExercise}
                  onToggleRestDay={toggleRestDay}
                />
              ))}
            </div>
          )}

          {/* Progress Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Program Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <StatCard label="Total Weeks" value={totalWeeks} icon={<Calendar className="h-5 w-5" />} />
                <StatCard label="Training Days/Week" value={user.fitnessProfile.daysPerWeek} icon={<Dumbbell className="h-5 w-5" />} />
                <StatCard label="Session Duration" value={`~${Math.round(totalDurationThisWeek / trainingDaysThisWeek)}min`} icon={<Timer className="h-5 w-5" />} />
                <StatCard label="Focus" value={getGoalFocus(user.fitnessProfile.goal)} icon={<Target className="h-5 w-5" />} />
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </AnimatedPage>
  );
}

interface DayPlanCardProps {
  day: DayPlan;
  dayIndex: number;
  weekIndex: number;
  isEditing: boolean;
  editedPlan: WeeklyPlan[];
  onUpdateExercise: (weekIndex: number, dayIndex: number, exerciseIndex: number, updates: Partial<ExercisePlan>) => void;
  onAddExercise: (weekIndex: number, dayIndex: number) => void;
  onRemoveExercise: (weekIndex: number, dayIndex: number, exerciseIndex: number) => void;
  onToggleRestDay: (weekIndex: number, dayIndex: number) => void;
}

function DayPlanCard({
  day,
  dayIndex,
  weekIndex,
  isEditing,
  editedPlan,
  onUpdateExercise,
  onAddExercise,
  onRemoveExercise,
  onToggleRestDay
}: DayPlanCardProps) {
  const editedDay = editedPlan[weekIndex]?.days[dayIndex] || day;
  const isRestDay = editedDay.isRestDay;
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  if (isRestDay) {
    return (
      <Card className="border-border/50 bg-muted/30">
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="w-10 text-center text-sm font-medium text-muted-foreground">{dayNames[dayIndex]}</span>
              <div>
                <p className="font-medium text-foreground">{day.label}</p>
                <p className="text-caption text-muted-foreground">{day.focus}</p>
              </div>
            </div>
            {isEditing ? (
              <Button variant="ghost" size="sm" onClick={() => onToggleRestDay(weekIndex, dayIndex)}>
                Make Training Day
              </Button>
            ) : (
              <Badge variant="secondary" className="text-caption">Rest Day</Badge>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="py-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-3">
          <div className="flex items-center gap-3">
            <span className="w-10 text-center text-sm font-medium text-muted-foreground">{dayNames[dayIndex]}</span>
            <div>
              <p className="font-medium text-foreground">{day.label}</p>
              <p className="text-caption text-muted-foreground">{day.focus} · ~{editedDay.estimatedDurationMinutes}min</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isEditing ? (
              <>
                <Badge variant="secondary" className="text-caption">{editedDay.exercises.length} exercises</Badge>
                <Badge variant="secondary" className="text-caption">{editedDay.estimatedDurationMinutes}min</Badge>
                <Button variant="ghost" size="icon" onClick={() => onToggleRestDay(weekIndex, dayIndex)} title="Make rest day" className="btn-icon">
                  <span className="text-caption">💤</span>
                </Button>
              </>
            ) : (
              <>
                <Badge variant="secondary" className="text-caption">{editedDay.exercises.length} exercises</Badge>
                <Badge variant="secondary" className="text-caption">{editedDay.estimatedDurationMinutes}min</Badge>
              </>
            )}
          </div>
        </div>

        <div className="space-y-2">
          {editedDay.exercises.map((exercise, index) => (
            <div key={index} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-xl bg-muted/50">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <span className="text-caption text-muted-foreground w-6 text-center flex-shrink-0">{index + 1}.</span>
                <div className="min-w-0">
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        type="text"
                        value={exercise.exerciseName}
                        onChange={(e) => onUpdateExercise(weekIndex, dayIndex, index, { exerciseName: e.target.value })}
                        className="w-40 text-sm"
                        placeholder="Exercise name"
                      />
                      <Input
                        type="number"
                        value={exercise.sets}
                        onChange={(e) => onUpdateExercise(weekIndex, dayIndex, index, { sets: parseInt(e.target.value) || 0 })}
                        className="w-16 text-sm"
                        placeholder="Sets"
                        min={1}
                      />
                      <Input
                        type="text"
                        value={typeof exercise.reps === 'string' ? exercise.reps : String(exercise.reps)}
                        onChange={(e) => onUpdateExercise(weekIndex, dayIndex, index, { reps: e.target.value })}
                        className="w-24 text-sm"
                        placeholder="Reps (e.g., 8-12)"
                      />
                      <Input
                        type="number"
                        value={exercise.restSeconds}
                        onChange={(e) => onUpdateExercise(weekIndex, dayIndex, index, { restSeconds: parseInt(e.target.value) || 0 })}
                        className="w-18 text-sm"
                        placeholder="Rest (s)"
                        min={0}
                      />
                      <Input
                        type="number"
                        value={exercise.rpe || 8}
                        onChange={(e) => onUpdateExercise(weekIndex, dayIndex, index, { rpe: parseInt(e.target.value) || 8 })}
                        className="w-14 text-sm"
                        placeholder="RPE"
                        min={1}
                        max={10}
                      />
                    </div>
                  ) : (
                    <>
                      <p className="font-medium text-foreground">{exercise.exerciseName}</p>
                      <p className="text-caption text-muted-foreground">{exercise.notes}</p>
                    </>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isEditing ? (
                  <>
                    {editedDay.exercises.length > 1 && (
                      <Button variant="ghost" size="icon" onClick={() => onRemoveExercise(weekIndex, dayIndex, index)} title="Remove exercise" className="btn-icon text-error">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <Badge variant="secondary" className="text-caption">{exercise.sets} sets</Badge>
                    <Badge variant="secondary" className="text-caption">{typeof exercise.reps === 'string' ? exercise.reps : `${exercise.reps} reps`}</Badge>
                    <Badge variant="secondary" className="text-caption">RPE {exercise.rpe}</Badge>
                    <Badge variant="secondary" className="text-caption">{exercise.restSeconds}s rest</Badge>
                  </>
                )}
              </div>
            </div>
          ))}
          {isEditing && (
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => onAddExercise(weekIndex, dayIndex)}
            >
              <Plus className="h-4 w-4" />
              Add Exercise
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function StatCard({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="text-center p-4 rounded-2xl bg-muted">
      <div className="flex items-center justify-center gap-2 text-muted-foreground mb-2">
        {icon}
      </div>
      <p className="font-display text-2xl font-bold tabular-nums text-foreground">{value}</p>
      <p className="text-caption text-muted-foreground">{label}</p>
    </div>
  );
}

function getPhaseName(week: number): string {
  if (week <= 2) return 'Foundation';
  if (week <= 4) return 'Build';
  if (week <= 6) return 'Strength';
  return 'Peak';
}

function getGoalFocus(goal: string): string {
  const focuses: Record<string, string> = {
    strength: 'Max Strength',
    hypertrophy: 'Muscle Growth',
    'weight-loss': 'Fat Loss',
    endurance: 'Stamina',
    mobility: 'Movement Quality',
    'general-fitness': 'Balanced',
  };
  return focuses[goal] || 'General';
}

function formatPlanForExport(plans: WeeklyPlan[]): string {
  let text = 'KineticAI Workout Plan\n';
  text += '========================\n\n';

  plans.forEach((plan) => {
    text += `Week ${plan.weekNumber}\n`;
    text += '-'.repeat(20) + '\n\n';

    plan.days.forEach((day) => {
      text += `${day.label}: `;
      if (day.isRestDay) {
        text += 'Rest\n';
      } else {
        text += `${day.focus} (${day.estimatedDurationMinutes}min)\n`;
        day.exercises.forEach((ex) => {
          text += `  ${ex.sets}×${ex.reps} ${ex.exerciseName} @RPE${ex.rpe}, ${ex.restSeconds}s rest\n`;
        });
      }
      text += '\n';
    });

    text += '\n';
  });

  text += 'Generated by KineticAI\n';
  text += 'Consult a professional before starting any exercise program.\n';

  return text;
}