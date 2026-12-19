import type { FitnessProfile } from '@/types/user';

export interface MealEntry {
  id: string;
  date: string; // ISO date string
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  foodId: string;
  foodName: string;
  servings: number;
  quantity: number; // User-entered quantity
  unit: 'g' | 'kg'; // User-entered unit (grams or kilograms)
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface DailyNutrition {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  meals: MealEntry[];
}

export interface NutritionTargets {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

// Frequent food item derived from user's meal history
export interface FrequentFoodItem {
  foodId: string;
  foodName: string;
  count: number;
  lastUsed: string; // ISO date string
  avgQuantity: number;
  avgUnit: 'g' | 'kg';
  avgCalories: number;
  avgProtein: number;
  avgCarbs: number;
  avgFat: number;
  avgFiber: number;
}

// Calculate nutrition targets from profile
export function calculateTargets(profile: FitnessProfile): NutritionTargets {
  const { weightKg, goal, age, heightCm, sex, level, daysPerWeek } = profile;

  // BMR using Mifflin-St Jeor
  let bmr = 10 * weightKg + 6.25 * heightCm - 5 * age;
  bmr += sex === 'male' ? 5 : -161;

  // Activity multiplier
  const activityMultipliers: Record<typeof level, number> = {
    beginner: 1.2,
    intermediate: 1.35,
    advanced: 1.5,
  };
  const dayFactor = Math.min(daysPerWeek / 7, 1);
  const multiplier = activityMultipliers[level] * (0.7 + 0.3 * dayFactor);

  const tdee = Math.round(bmr * multiplier);

  // Calorie adjustment by goal
  let calorieAdjustment = 0;
  switch (goal) {
    case 'weight-loss':
      calorieAdjustment = -500;
      break;
    case 'hypertrophy':
    case 'strength':
      calorieAdjustment = 300;
      break;
    case 'endurance':
      calorieAdjustment = 200;
      break;
    default:
      calorieAdjustment = 0;
  }

  const calories = Math.round(tdee + calorieAdjustment);

  // Protein: 1.6-2.2g/kg
  let proteinPerKg = 1.8;
  if (goal === 'hypertrophy' || goal === 'strength') proteinPerKg = 2.2;
  if (goal === 'weight-loss') proteinPerKg = 2.0;
  if (goal === 'endurance') proteinPerKg = 1.6;
  const protein = Math.round(weightKg * proteinPerKg);

  // Fat: 0.8-1g/kg
  const fat = Math.round(weightKg * 0.9);

  // Carbs: remaining calories
  const proteinCals = protein * 4;
  const fatCals = fat * 9;
  const carbs = Math.max(0, Math.round((calories - proteinCals - fatCals) / 4));

  // Fiber: 14g per 1000 calories, minimum 25g
  const fiber = Math.max(25, Math.round((calories / 1000) * 14));

  return { calories, protein, carbs, fat, fiber };
}

// Format macro value with unit
export function formatMacro(value: number, unit: 'g' | 'kcal' = 'g'): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k${unit}`;
  return `${Math.round(value)}${unit}`;
}

// Calculate percentage of target
export function calculatePercentage(current: number, target: number): number {
  if (target === 0) return 0;
  return Math.min(100, Math.round((current / target) * 100));
}

// Compute frequent foods from meal history
export function getFrequentFoods(meals: MealEntry[], limit: number = 10): FrequentFoodItem[] {
  const foodMap = new Map<string, {
    foodName: string;
    entries: MealEntry[];
  }>();

  meals.forEach((meal) => {
    const existing = foodMap.get(meal.foodId);
    if (existing) {
      existing.entries.push(meal);
    } else {
      foodMap.set(meal.foodId, { foodName: meal.foodName, entries: [meal] });
    }
  });

  const frequentFoods: FrequentFoodItem[] = Array.from(foodMap.entries()).map(([foodId, data]) => {
    const entries = data.entries;
    const count = entries.length;
    const lastUsed = entries.reduce((latest, meal) => meal.date > latest ? meal.date : latest, '');
    const avgQuantity = entries.reduce((sum, m) => sum + m.quantity, 0) / count;
    const avgUnit = entries[0].unit; // Use the most recent unit
    const avgCalories = Math.round(entries.reduce((sum, m) => sum + m.calories, 0) / count);
    const avgProtein = Math.round(entries.reduce((sum, m) => sum + m.protein, 0) / count * 10) / 10;
    const avgCarbs = Math.round(entries.reduce((sum, m) => sum + m.carbs, 0) / count * 10) / 10;
    const avgFat = Math.round(entries.reduce((sum, m) => sum + m.fat, 0) / count * 10) / 10;
    const avgFiber = Math.round(entries.reduce((sum, m) => sum + m.fiber, 0) / count * 10) / 10;

    return {
      foodId,
      foodName: data.foodName,
      count,
      lastUsed,
      avgQuantity,
      avgUnit,
      avgCalories,
      avgProtein,
      avgCarbs,
      avgFat,
      avgFiber,
    };
  });

  // Sort by count (descending), then by lastUsed (descending)
  return frequentFoods
    .sort((a, b) => b.count - a.count || (b.lastUsed > a.lastUsed ? 1 : -1))
    .slice(0, limit);
}