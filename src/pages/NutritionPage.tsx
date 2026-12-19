import { useState, useEffect, useMemo } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { useNutritionStore } from '@/stores/nutritionStore';
import {
  type MealEntry,
  type DailyNutrition,
  type NutritionTargets,
  type FrequentFoodItem,
  formatMacro,
  calculatePercentage,
  getFrequentFoods,
  calculateTargets,
} from '@/lib/nutrition/foodDatabase';
import { analyzeFoodWithAI, type AIFoodAnalysisResult } from '@/lib/nutrition/aiFoodAnalysis';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronLeft, ChevronRight, Plus, Trash2, Droplet, Flame, Drumstick, Target, Sparkles, Loader2, History, Repeat, Calculator, ArrowUpDown, Save } from 'lucide-react';
import { format, addDays, startOfWeek, endOfWeek, isToday } from 'date-fns';
import { cn } from '@/lib/utils/cn';
import { AnimatedPage } from '@/components/layout/AnimatedPage';

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
const MEAL_LABELS = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks',
};
const MEAL_ICONS = {
  breakfast: '🌅',
  lunch: '☀️',
  dinner: '🌙',
  snack: '🍎',
};

function getTodayISO(): string {
  return new Date().toISOString().split('T')[0];
}

export function NutritionPage() {
  const user = useAuthStore((s) => s.user);
  const { fitnessProfile } = user || {};

  const {
    targets,
    addMeal,
    removeMeal,
    getDailyNutrition,
    getNutritionHistory,
    setTargetsFromProfile,
    addWater,
    getWaterForDate,
    meals: allMeals,
  } = useNutritionStore();

  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [selectedMealType, setSelectedMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('breakfast');
  const [showFoodSearch, setShowFoodSearch] = useState(false);

  // AI Food Analysis state
  const [aiFoodQuery, setAiFoodQuery] = useState('');
  const [aiFoodResult, setAiFoodResult] = useState<AIFoodAnalysisResult | null>(null);
  const [aiFoodLoading, setAiFoodLoading] = useState(false);
  const [aiFoodError, setAiFoodError] = useState('');
  const [aiQuantity, setAiQuantity] = useState(100);
  const [aiUnit, setAiUnit] = useState<'g' | 'kg'>('g');

  // Edit Targets state
  const [showEditTargets, setShowEditTargets] = useState(false);
  const [editTargets, setEditTargets] = useState<NutritionTargets>({
    calories: 2000,
    protein: 150,
    carbs: 200,
    fat: 70,
    fiber: 25,
  });
  const [editTargetsError, setEditTargetsError] = useState('');

  const { setTargets } = useNutritionStore();

  // Initialize edit targets from current targets or calculate from profile
  useEffect(() => {
    if (targets) {
      setEditTargets(targets);
    } else if (fitnessProfile) {
      // Calculate from profile as fallback
      const calculated = calculateTargets(fitnessProfile);
      setEditTargets(calculated);
    }
  }, [targets, fitnessProfile]);

  const handleSaveTargets = () => {
    // Validate targets
    if (editTargets.calories < 800 || editTargets.calories > 5000) {
      setEditTargetsError('Calories must be between 800 and 5000');
      return;
    }
    if (editTargets.protein < 20 || editTargets.protein > 400) {
      setEditTargetsError('Protein must be between 20g and 400g');
      return;
    }
    if (editTargets.carbs < 20 || editTargets.carbs > 800) {
      setEditTargetsError('Carbs must be between 20g and 800g');
      return;
    }
    if (editTargets.fat < 20 || editTargets.fat > 300) {
      setEditTargetsError('Fat must be between 20g and 300g');
      return;
    }
    if (editTargets.fiber < 5 || editTargets.fiber > 100) {
      setEditTargetsError('Fiber must be between 5g and 100g');
      return;
    }

    // Check macro calories match (approximately)
    const calcCalories = editTargets.protein * 4 + editTargets.carbs * 4 + editTargets.fat * 9;
    if (Math.abs(calcCalories - editTargets.calories) > editTargets.calories * 0.15) {
      setEditTargetsError('Macros do not match calories. Check your values.');
      return;
    }

    setEditTargetsError('');
    setTargets(editTargets);
    setShowEditTargets(false);
  };

  const handleResetToProfile = () => {
    if (fitnessProfile) {
      const calculated = calculateTargets(fitnessProfile);
      setEditTargets(calculated);
      setEditTargetsError('');
    }
  };

  useEffect(() => {
    if (fitnessProfile && !targets) {
      setTargetsFromProfile(fitnessProfile);
    }
  }, [fitnessProfile, targets, setTargetsFromProfile]);

  const dailyNutrition = useMemo(() => getDailyNutrition(selectedDate), [getDailyNutrition, selectedDate]);
  const mealsForDate = useMemo(() => allMeals.filter((m) => m.date === selectedDate), [allMeals, selectedDate]);
  const waterForDate = getWaterForDate(selectedDate);

  const weekStart = startOfWeek(new Date(selectedDate), { weekStartsOn: 1 });
  const weekEnd = endOfWeek(new Date(selectedDate), { weekStartsOn: 1 });
  const weeklyHistory = useMemo(
    () => getNutritionHistory(
      weekStart.toISOString().split('T')[0],
      weekEnd.toISOString().split('T')[0]
    ),
    [getNutritionHistory, selectedDate]
  );

  const frequentFoods = useMemo(
    () => getFrequentFoods(allMeals, 10),
    [allMeals]
  );

  const mealsByType = useMemo(() => {
    const grouped: Record<string, MealEntry[]> = {};
    MEAL_TYPES.forEach((type) => {
      grouped[type] = mealsForDate.filter((m) => m.mealType === type);
    });
    return grouped;
  }, [mealsForDate]);

  const percentages = useMemo(() => {
    if (!targets) return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    return {
      calories: calculatePercentage(dailyNutrition.calories, targets.calories),
      protein: calculatePercentage(dailyNutrition.protein, targets.protein),
      carbs: calculatePercentage(dailyNutrition.carbs, targets.carbs),
      fat: calculatePercentage(dailyNutrition.fat, targets.fat),
      fiber: calculatePercentage(dailyNutrition.fiber, targets.fiber),
    };
  }, [dailyNutrition, targets]);

  const handleAddFrequentFood = (food: FrequentFoodItem, quantity: number, unit: 'g' | 'kg') => {
    const quantityInGrams = unit === 'kg' ? quantity * 1000 : quantity;
    const baseQuantityInGrams = food.avgUnit === 'kg' ? food.avgQuantity * 1000 : food.avgQuantity;
    const multiplier = quantityInGrams / baseQuantityInGrams;

    const nutrition = {
      calories: Math.round(food.avgCalories * multiplier),
      protein: Math.round(food.avgProtein * multiplier * 10) / 10,
      carbs: Math.round(food.avgCarbs * multiplier * 10) / 10,
      fat: Math.round(food.avgFat * multiplier * 10) / 10,
      fiber: Math.round(food.avgFiber * multiplier * 10) / 10,
    };
    addMeal({
      date: selectedDate,
      mealType: selectedMealType,
      foodId: food.foodId,
      foodName: food.foodName,
      servings: multiplier,
      quantity,
      unit,
      ...nutrition,
    });
    setShowFoodSearch(false);
  };

  const handleAnalyzeFood = async () => {
    if (!aiFoodQuery.trim()) return;

    setAiFoodLoading(true);
    setAiFoodError('');
    setAiFoodResult(null);

    try {
      const result = await analyzeFoodWithAI(aiFoodQuery.trim());
      if (result && 'calories' in result) {
        setAiFoodResult(result);
      } else if (result && 'message' in result) {
        setAiFoodError(result.message);
      } else {
        setAiFoodError('Could not analyze this food. Try a more specific description.');
      }
    } catch (error) {
      setAiFoodError('Analysis failed. Please try again.');
      console.error('AI food analysis error:', error);
    } finally {
      setAiFoodLoading(false);
    }
  };

  const handleAddAiFood = () => {
    if (!aiFoodResult) return;

    const quantityInGrams = aiUnit === 'kg' ? aiQuantity * 1000 : aiQuantity;
    const servingMultiplier = quantityInGrams / (aiFoodResult.servingGrams || 100);

    const nutrition = {
      calories: Math.round(aiFoodResult.calories * servingMultiplier),
      protein: Math.round(aiFoodResult.protein * servingMultiplier * 10) / 10,
      carbs: Math.round(aiFoodResult.carbs * servingMultiplier * 10) / 10,
      fat: Math.round(aiFoodResult.fat * servingMultiplier * 10) / 10,
      fiber: Math.round(aiFoodResult.fiber * servingMultiplier * 10) / 10,
    };

    const aiFoodId = `ai-${Date.now()}-${aiFoodResult.name.toLowerCase().replace(/\s+/g, '-')}`;

    addMeal({
      date: selectedDate,
      mealType: selectedMealType,
      foodId: aiFoodId,
      foodName: `${aiFoodResult.name} (AI)`,
      servings: servingMultiplier,
      quantity: aiQuantity,
      unit: aiUnit,
      ...nutrition,
    });

    setAiFoodQuery('');
    setAiFoodResult(null);
    setAiQuantity(100);
    setAiUnit('g');
    setShowFoodSearch(false);
  };

  const handleDateChange = (delta: number) => {
    const newDate = addDays(new Date(selectedDate), delta);
    setSelectedDate(newDate.toISOString().split('T')[0]);
  };

  const handleQuickWater = (ml: number) => {
    addWater(selectedDate, ml);
  };

  if (!fitnessProfile) {
    return (
      <AnimatedPage showNav={false} className="flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <Drumstick className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-heading-lg text-foreground mb-2">Complete Onboarding First</h2>
            <p className="text-body-sm text-muted-foreground mb-6">
              Nutrition tracking needs your fitness profile to calculate personalized macro targets.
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
            <h1 className="text-display-md text-foreground">Nutrition</h1>
            <p className="text-body-sm text-muted-foreground mt-1">
              {targets
                ? `Target: ${formatMacro(targets.calories, 'kcal')} • ${formatMacro(targets.protein)}P / ${formatMacro(targets.carbs)}C / ${formatMacro(targets.fat)}F`
                : 'Calculating targets...'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setShowEditTargets(true)} className="gap-2">
              <Calculator className="h-4 w-4" />
              <span className="hidden sm:inline">Edit Targets</span>
            </Button>
            <Dialog open={showEditTargets} onOpenChange={setShowEditTargets}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Calculator className="h-5 w-5" />
                    Edit Nutrition Targets
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <p className="text-body-sm text-muted-foreground">
                    Manually adjust your daily macro targets. Values are saved and used for progress tracking.
                  </p>
                  {editTargetsError && (
                    <div className="p-3 rounded-xl bg-error/10 border border-error/20 text-error text-body-sm">
                      {editTargetsError}
                    </div>
                  )}
                  <div className="space-y-3">
                    <TargetInput
                      label="Calories"
                      value={editTargets.calories}
                      onChange={(v) => setEditTargets((prev) => ({ ...prev, calories: v }))}
                      unit="kcal"
                      min={800}
                      max={5000}
                      icon={Flame}
                      color="accent-coral"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <TargetInput
                        label="Protein"
                        value={editTargets.protein}
                        onChange={(v) => setEditTargets((prev) => ({ ...prev, protein: v }))}
                        unit="g"
                        min={20}
                        max={400}
                        icon={Drumstick}
                        color="error"
                      />
                      <TargetInput
                        label="Carbs"
                        value={editTargets.carbs}
                        onChange={(v) => setEditTargets((prev) => ({ ...prev, carbs: v }))}
                        unit="g"
                        min={20}
                        max={800}
                        icon={Target}
                        color="warning"
                      />
                      <TargetInput
                        label="Fat"
                        value={editTargets.fat}
                        onChange={(v) => setEditTargets((prev) => ({ ...prev, fat: v }))}
                        unit="g"
                        min={20}
                        max={300}
                        icon={Target}
                        color="accent-amber"
                      />
                      <TargetInput
                        label="Fiber"
                        value={editTargets.fiber}
                        onChange={(v) => setEditTargets((prev) => ({ ...prev, fiber: v }))}
                        unit="g"
                        min={5}
                        max={100}
                        icon={Target}
                        color="success"
                      />
                    </div>
                  </div>
                  <div className="pt-2 border-t border-border flex flex-col sm:flex-row gap-3">
                    <Button variant="secondary" onClick={handleResetToProfile} className="flex-1 flex items-center justify-center gap-2">
                      <ArrowUpDown className="h-4 w-4" />
                      Reset from Profile
                    </Button>
                    <Button onClick={handleSaveTargets} className="flex-1 flex items-center justify-center gap-2">
                      <Save className="h-4 w-4" />
                      Save Targets
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            <Button variant="secondary" onClick={() => handleDateChange(-1)} className="btn-icon">
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button variant="ghost" className="px-4">
              {isToday(new Date(selectedDate)) ? 'Today' : format(new Date(selectedDate), 'MMM d, yyyy')}
            </Button>
            <Button variant="secondary" onClick={() => handleDateChange(1)} className="btn-icon">
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="page-content">
        <div className="container-wide space-y-6">
          {/* Macro Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <MacroCard
              label="Calories"
              current={dailyNutrition.calories}
              target={targets?.calories || 0}
              percentage={percentages.calories}
              unit="kcal"
              color="accent-coral"
              icon={Flame}
            />
            <MacroCard
              label="Protein"
              current={dailyNutrition.protein}
              target={targets?.protein || 0}
              percentage={percentages.protein}
              unit="g"
              color="error"
              icon={Drumstick}
            />
            <MacroCard
              label="Carbs"
              current={dailyNutrition.carbs}
              target={targets?.carbs || 0}
              percentage={percentages.carbs}
              unit="g"
              color="warning"
              icon={Target}
            />
            <MacroCard
              label="Fat"
              current={dailyNutrition.fat}
              target={targets?.fat || 0}
              percentage={percentages.fat}
              unit="g"
              color="accent-amber"
              icon={Target}
            />
            <MacroCard
              label="Fiber"
              current={dailyNutrition.fiber}
              target={targets?.fiber || 0}
              percentage={percentages.fiber}
              unit="g"
              color="success"
              icon={Target}
            />
            <WaterCard
              current={waterForDate}
              target={2500}
              onAdd={handleQuickWater}
            />
          </div>

          {/* Meals */}
          <div className="space-y-4">
            {MEAL_TYPES.map((mealType) => (
              <MealSection
                key={mealType}
                mealType={mealType}
                meals={mealsByType[mealType]}
                onAdd={() => {
                  setSelectedMealType(mealType);
                  setShowFoodSearch(true);
                }}
                onRemove={removeMeal}
              />
            ))}
          </div>

          {/* Weekly Overview */}
          <WeeklyOverview history={weeklyHistory} targets={targets} />

          {/* Food Search Dialog */}
          <Dialog open={showFoodSearch} onOpenChange={setShowFoodSearch}>
            <DialogContent className="max-w-2xl max-h-[80vh]">
              <DialogHeader>
                <DialogTitle>Add Food to {MEAL_LABELS[selectedMealType]}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <Tabs defaultValue="ai" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="ai">
                      <Sparkles className="h-4 w-4 mr-2" />
                      AI Analysis
                    </TabsTrigger>
                    <TabsTrigger value="recent">
                      <History className="h-4 w-4 mr-2" />
                      Recent Foods
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="ai" className="space-y-4">
                    <div className="space-y-3">
                      <p className="text-body-sm text-muted-foreground">
                        Describe any food in natural language and AI will estimate its nutrition facts.
                      </p>
                      <div className="relative">
                        <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="e.g., 'grilled chicken breast with rice', '1 cup greek yogurt with honey and berries'"
                          value={aiFoodQuery}
                          onChange={(e) => setAiFoodQuery(e.target.value)}
                          className="pl-10"
                          onKeyDown={(e) => e.key === 'Enter' && !aiFoodLoading && handleAnalyzeFood()}
                        />
                      </div>
                      <Button
                        className="w-full"
                        onClick={handleAnalyzeFood}
                        disabled={aiFoodLoading || !aiFoodQuery.trim()}
                      >
                        {aiFoodLoading ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            Analyzing...
                          </>
                        ) : (
                          'Analyze Food'
                        )}
                      </Button>

                      {aiFoodError && (
                        <p className="text-body-sm text-error">{aiFoodError}</p>
                      )}

                      {aiFoodResult && (
                        <div className="card p-4 space-y-3">
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="font-medium text-foreground">{aiFoodResult.name}</p>
                              <p className="text-caption text-muted-foreground">
                                Serving: {aiFoodResult.servingSize} (~{aiFoodResult.servingGrams}g) · Confidence: {Math.round(aiFoodResult.confidence * 100)}%
                              </p>
                            </div>
                            <span className="badge-info text-caption">AI Estimated</span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="p-2 rounded-xl bg-muted">
                              <p className="text-body font-bold text-error">{Math.round(aiFoodResult.calories * (aiUnit === 'kg' ? aiQuantity * 1000 : aiQuantity) / (aiFoodResult.servingGrams || 100))} kcal</p>
                              <p className="text-caption text-muted-foreground">Calories</p>
                            </div>
                            <div className="p-2 rounded-xl bg-muted">
                              <p className="text-body font-bold text-warning">{Math.round(aiFoodResult.protein * (aiUnit === 'kg' ? aiQuantity * 1000 : aiQuantity) / (aiFoodResult.servingGrams || 100) * 10) / 10}g</p>
                              <p className="text-caption text-muted-foreground">Protein</p>
                            </div>
                            <div className="p-2 rounded-xl bg-muted">
                              <p className="text-body font-bold text-success">{Math.round(aiFoodResult.carbs * (aiUnit === 'kg' ? aiQuantity * 1000 : aiQuantity) / (aiFoodResult.servingGrams || 100) * 10) / 10}g</p>
                              <p className="text-caption text-muted-foreground">Carbs</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="p-2 rounded-xl bg-muted">
                              <p className="text-body font-bold text-accent-amber">{Math.round(aiFoodResult.fat * (aiUnit === 'kg' ? aiQuantity * 1000 : aiQuantity) / (aiFoodResult.servingGrams || 100) * 10) / 10}g</p>
                              <p className="text-caption text-muted-foreground">Fat</p>
                            </div>
                            <div className="p-2 rounded-xl bg-muted">
                              <p className="text-body font-bold text-info">{Math.round(aiFoodResult.fiber * (aiUnit === 'kg' ? aiQuantity * 1000 : aiQuantity) / (aiFoodResult.servingGrams || 100) * 10) / 10}g</p>
                              <p className="text-caption text-muted-foreground">Fiber</p>
                            </div>
                          </div>
                          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                            <div className="flex items-center gap-2">
                              <Label htmlFor="ai-quantity" className="text-body-sm">Quantity:</Label>
                              <Input
                                id="ai-quantity"
                                type="number"
                                step="1"
                                min="1"
                                value={aiQuantity}
                                onChange={(e) => setAiQuantity(parseInt(e.target.value) || 1)}
                                className="w-24 text-center"
                              />
                              <Select value={aiUnit} onValueChange={(value) => setAiUnit(value as 'g' | 'kg')}>
                                <SelectTrigger className="w-[80px]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="g">Grams (g)</SelectItem>
                                  <SelectItem value="kg">Kilograms (kg)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <Button className="w-full" onClick={handleAddAiFood}>
                            Add to {MEAL_LABELS[selectedMealType]}
                          </Button>
                        </div>
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="recent" className="space-y-4">
                    {frequentFoods.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <History className="mx-auto h-12 w-12 mb-3 opacity-50" />
                        <p className="text-body-sm">No recent foods yet</p>
                        <p className="text-caption">Use AI Analysis to add foods and they'll appear here</p>
                      </div>
                    ) : (
                      <div className="max-h-60 overflow-y-auto space-y-2">
                        {frequentFoods.map((food) => (
                          <FrequentFoodResult
                            key={food.foodId}
                            food={food}
                            onAdd={handleAddFrequentFood}
                          />
                        ))}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </main>
    </AnimatedPage>
  );
}

interface MacroCardProps {
  label: string;
  current: number;
  target: number;
  percentage: number;
  unit: string;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
}

function MacroCard({ label, current, target, percentage, unit, color, icon: Icon }: MacroCardProps) {
  const colorMap: Record<string, { icon: string; bg: string; border: string }> = {
    'accent-coral': { icon: 'text-accent-coral', bg: 'bg-accent-coral/10', border: 'border-accent-coral/20' },
    'error': { icon: 'text-error', bg: 'bg-error/10', border: 'border-error/20' },
    'warning': { icon: 'text-warning', bg: 'bg-warning/10', border: 'border-warning/20' },
    'accent-amber': { icon: 'text-accent-amber', bg: 'bg-accent-amber/10', border: 'border-accent-amber/20' },
    'success': { icon: 'text-success', bg: 'bg-success/10', border: 'border-success/20' },
    'info': { icon: 'text-info', bg: 'bg-info/10', border: 'border-info/20' },
  };

  const colors = colorMap[color] || colorMap['primary'];

  return (
    <Card className={`${colors.bg} ${colors.border} border`}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-caption text-muted-foreground flex items-center gap-1">
            <Icon className={cn('h-4 w-4', colors.icon)} />
            {label}
          </span>
          <span className="text-caption font-medium">{percentage}%</span>
        </div>
        <div className="flex items-baseline gap-1 mb-2">
          <span className="text-2xl font-bold tabular-nums text-foreground">{formatMacro(current, unit as 'g' | 'kcal')}</span>
          <span className="text-muted-foreground">/ {formatMacro(target, unit as 'g' | 'kcal')}</span>
        </div>
        <Progress value={percentage} className="h-2" />
      </CardContent>
    </Card>
  );
}

function WaterCard({ current, target, onAdd }: { current: number; target: number; onAdd: (ml: number) => void }) {
  const percentage = calculatePercentage(current, target);

  return (
    <Card className="bg-info/10 border-info/20 border">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-caption text-muted-foreground flex items-center gap-1">
            <Droplet className="h-4 w-4 text-info" /> Water
          </span>
          <span className="text-caption font-medium">{percentage}%</span>
        </div>
        <div className="flex items-baseline gap-1 mb-2">
          <span className="text-2xl font-bold tabular-nums text-foreground">{Math.round(current / 1000 * 10) / 10}L</span>
          <span className="text-muted-foreground">/ {target / 1000}L</span>
        </div>
        <Progress value={percentage} className="h-2 mb-3" />
        <div className="flex gap-1">
          {[100, 250, 500].map((ml) => (
            <Button
              key={ml}
              variant="secondary"
              size="sm"
              className="flex-1 py-1 text-caption"
              onClick={() => onAdd(ml)}
            >
              +{ml}ml
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function MealSection({ mealType, meals, onAdd, onRemove }: {
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  meals: MealEntry[];
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  const mealCalories = meals.reduce((sum, m) => sum + m.calories, 0);

  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{MEAL_ICONS[mealType]}</span>
            <div>
              <h3 className="font-medium text-foreground capitalize">{MEAL_LABELS[mealType]}</h3>
              <p className="text-caption text-muted-foreground">
                {meals.length} item{meals.length !== 1 ? 's' : ''} · {mealCalories} kcal
              </p>
            </div>
          </div>
          <Button size="sm" onClick={onAdd}>
            <Plus className="h-4 w-4 mr-1" /> Add
          </Button>
        </div>

        {meals.length === 0 ? (
          <p className="text-center text-muted-foreground py-4">No items logged yet</p>
        ) : (
          <div className="space-y-2">
            {meals.map((meal) => (
              <MealItem key={meal.id} meal={meal} onRemove={onRemove} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MealItem({ meal, onRemove }: { meal: MealEntry; onRemove: (id: string) => void }) {
  const qtyDisplay = meal.unit === 'kg' ? `${(meal.quantity / 1000).toFixed(2)} kg` : `${meal.quantity} g`;
  return (
    <div className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground truncate">{meal.foodName}</p>
        <p className="text-caption text-muted-foreground">
          {qtyDisplay} · {meal.protein}g P · {meal.carbs}g C · {meal.fat}g F
        </p>
      </div>
      <div className="flex items-center gap-2 ml-4">
        <span className="font-mono font-bold text-sm text-foreground">{meal.calories} kcal</span>
        <Button
          variant="ghost"
          size="icon"
          className="btn-icon text-error hover:bg-error/10"
          onClick={() => onRemove(meal.id)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function FrequentFoodResult({ food, onAdd }: { food: FrequentFoodItem; onAdd: (food: FrequentFoodItem, quantity: number, unit: 'g' | 'kg') => void }) {
  const [quantity, setQuantity] = useState(food.avgQuantity);
  const [unit, setUnit] = useState<'g' | 'kg'>(food.avgUnit);

  const quantityInGrams = unit === 'kg' ? quantity * 1000 : quantity;
  const multiplier = quantityInGrams / (food.avgQuantity * (food.avgUnit === 'kg' ? 1000 : 1));

  const calcCalories = Math.round(food.avgCalories * multiplier);
  const calcProtein = Math.round(food.avgProtein * multiplier * 10) / 10;
  const calcCarbs = Math.round(food.avgCarbs * multiplier * 10) / 10;
  const calcFat = Math.round(food.avgFat * multiplier * 10) / 10;
  const calcFiber = Math.round(food.avgFiber * multiplier * 10) / 10;

  return (
    <div className="card p-3 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-medium text-foreground">{food.foodName}</p>
          <p className="text-caption text-muted-foreground">
            Used {food.count}x · Last: {format(new Date(food.lastUsed), 'MMM d')} ·
            {food.avgProtein}g P / {food.avgCarbs}g C / {food.avgFat}g F (per {food.avgUnit === 'kg' ? (food.avgQuantity/1000).toFixed(2)+' kg' : Math.round(food.avgQuantity)+' g'})
          </p>
        </div>
        <span className="text-caption text-muted-foreground font-mono whitespace-nowrap">{calcCalories} kcal</span>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-caption">
        <div className="p-2 rounded-xl bg-muted">
          <p className="font-bold text-error">{calcCalories} kcal</p>
          <p className="text-muted-foreground">Calories</p>
        </div>
        <div className="p-2 rounded-xl bg-muted">
          <p className="font-bold text-warning">{calcProtein}g</p>
          <p className="text-muted-foreground">Protein</p>
        </div>
        <div className="p-2 rounded-xl bg-muted">
          <p className="font-bold text-success">{calcCarbs}g</p>
          <p className="text-muted-foreground">Carbs</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center text-caption">
        <div className="p-2 rounded-xl bg-muted">
          <p className="font-bold text-accent-amber">{calcFat}g</p>
          <p className="text-muted-foreground">Fat</p>
        </div>
        <div className="p-2 rounded-xl bg-muted">
          <p className="font-bold text-info">{calcFiber}g</p>
          <p className="text-muted-foreground">Fiber</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 pt-2 border-t border-border">
        <div className="flex items-center gap-2">
          <Label htmlFor={`freq-qty-${food.foodId}`} className="text-body-sm">Quantity:</Label>
          <Input
            id={`freq-qty-${food.foodId}`}
            type="number"
            step={unit === 'kg' ? "0.01" : "1"}
            min={unit === 'kg' ? "0.01" : "1"}
            value={quantity}
            onChange={(e) => setQuantity(parseFloat(e.target.value) || (unit === 'kg' ? 0.01 : 1))}
            className="w-24 text-center"
          />
          <Select value={unit} onValueChange={(value) => setUnit(value as 'g' | 'kg')}>
            <SelectTrigger className="w-[80px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="g">Grams (g)</SelectItem>
              <SelectItem value="kg">Kilograms (kg)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button size="sm" className="flex-1 sm:w-auto" onClick={() => onAdd(food, quantity, unit)}>
          <Repeat className="h-4 w-4 mr-1" /> Add
        </Button>
      </div>
    </div>
  );
}

function WeeklyOverview({ history, targets }: { history: DailyNutrition[]; targets: NutritionTargets | null }) {
  const avgCalories = history.length > 0
    ? Math.round(history.reduce((sum, d) => sum + d.calories, 0) / history.length)
    : 0;
  const avgProtein = history.length > 0
    ? Math.round(history.reduce((sum, d) => sum + d.protein, 0) / history.length * 10) / 10
    : 0;
  const daysOnTarget = history.filter(d =>
    targets && Math.abs(d.calories - targets.calories) < targets.calories * 0.15
  ).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="h-5 w-5" />
          Weekly Overview
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-6">
          <StatCard label="Avg Calories" value={formatMacro(avgCalories, 'kcal')} icon={<Flame className="h-5 w-5" />} />
          <StatCard label="Avg Protein" value={`${avgProtein}g`} icon={<Drumstick className="h-5 w-5" />} />
          <StatCard label="Days on Target" value={`${daysOnTarget}/${history.length}`} icon={<Target className="h-5 w-5" />} />
          <StatCard label="Adherence" value={`${history.length > 0 ? Math.round((daysOnTarget / history.length) * 100) : 0}%`} icon={<Target className="h-5 w-5" />} />
        </div>

        <div className="space-y-2">
          {history.map((day) => (
            <DailyBar key={day.date} day={day} targets={targets} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function DailyBar({ day, targets }: { day: DailyNutrition; targets: NutritionTargets | null }) {
  const isTodayDate = isToday(new Date(day.date));
  const caloriePct = targets ? calculatePercentage(day.calories, targets.calories) : 0;

  return (
    <div className={cn(
      'flex items-center gap-3 p-2 rounded-xl',
      isTodayDate ? 'bg-primary/5 border border-primary/20' : 'bg-muted/50'
    )}>
      <div className="w-20 text-caption font-medium">{format(new Date(day.date), 'EEE')}</div>
      <div className="flex-1 h-6 bg-muted rounded overflow-hidden relative">
        <div className="h-full bg-accent-coral/60 rounded" style={{ width: `${Math.min(100, caloriePct)}%` }} />
      </div>
      <div className="w-20 text-right text-caption text-muted-foreground font-mono">
        {formatMacro(day.calories, 'kcal')}
      </div>
      <div className="w-16 text-right text-caption text-muted-foreground">
        {day.protein}g P
      </div>
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="text-center p-4 rounded-2xl bg-muted">
      <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
        {icon}
      </div>
      <p className="font-display text-xl font-bold tabular-nums text-foreground">{value}</p>
      <p className="text-caption text-muted-foreground">{label}</p>
    </div>
  );
}

interface TargetInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  unit: string;
  min: number;
  max: number;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

function TargetInput({ label, value, onChange, unit, min, max, icon: Icon, color }: TargetInputProps) {
  const colorMap: Record<string, { icon: string; bg: string; border: string }> = {
    'accent-coral': { icon: 'text-accent-coral', bg: 'bg-accent-coral/10', border: 'border-accent-coral/20' },
    'error': { icon: 'text-error', bg: 'bg-error/10', border: 'border-error/20' },
    'warning': { icon: 'text-warning', bg: 'bg-warning/10', border: 'border-warning/20' },
    'accent-amber': { icon: 'text-accent-amber', bg: 'bg-accent-amber/10', border: 'border-accent-amber/20' },
    'success': { icon: 'text-success', bg: 'bg-success/10', border: 'border-success/20' },
    'info': { icon: 'text-info', bg: 'bg-info/10', border: 'border-info/20' },
  };

  const colors = colorMap[color] || colorMap['primary'];

  return (
    <div className={`${colors.bg} ${colors.border} border rounded-xl p-3`}>
      <div className="flex items-center gap-2 mb-2">
        <Icon className={cn('h-5 w-5', colors.icon)} />
        <Label className="text-body-sm font-medium text-foreground">{label}</Label>
      </div>
      <div className="flex items-center gap-2">
        <Input
          type="number"
          min={min}
          max={max}
          step={unit === 'kcal' ? 50 : 1}
          value={value}
          onChange={(e) => {
            const num = parseInt(e.target.value);
            if (!isNaN(num) && num >= min && num <= max) {
              onChange(num);
            }
          }}
          className="w-24 text-center font-mono font-bold"
          inputMode="numeric"
        />
        <span className="text-caption text-muted-foreground">{unit}</span>
      </div>
    </div>
  );
}