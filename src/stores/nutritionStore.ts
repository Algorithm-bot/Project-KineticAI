import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MealEntry, DailyNutrition, NutritionTargets } from '@/lib/nutrition/foodDatabase';
import { calculateTargets } from '@/lib/nutrition/foodDatabase';
import type { FitnessProfile } from '@/types/user';

interface NutritionState {
  // Meal entries
  meals: MealEntry[];

  // Targets (calculated from profile)
  targets: NutritionTargets | null;

  // Water tracking
  waterIntake: Record<string, number>; // date -> ml

  // Actions
  addMeal: (meal: Omit<MealEntry, 'id'>) => void;
  removeMeal: (id: string) => void;
  updateMeal: (id: string, updates: Partial<MealEntry>) => void;
  clearMealsForDate: (date: string) => void;

  // Get meals for a specific date
  getMealsForDate: (date: string) => MealEntry[];

  // Get daily nutrition for a date
  getDailyNutrition: (date: string) => DailyNutrition;

  // Get nutrition for date range
  getNutritionHistory: (startDate: string, endDate: string) => DailyNutrition[];

  // Set targets from profile
  setTargetsFromProfile: (profile: FitnessProfile) => void;
  setTargets: (targets: NutritionTargets) => void;

  // Water tracking
  addWater: (date: string, ml: number) => void;
  getWaterForDate: (date: string) => number;

  // Clear all data
  clearAll: () => void;
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const useNutritionStore = create<NutritionState>()(
  persist(
    (set, get) => ({
      meals: [],
      targets: null,
      waterIntake: {},

      addMeal: (meal) => {
        const newMeal: MealEntry = {
          ...meal,
          id: generateId(),
        };
        set((state) => ({ meals: [...state.meals, newMeal] }));
      },

      removeMeal: (id) => {
        set((state) => ({ meals: state.meals.filter((m) => m.id !== id) }));
      },

      updateMeal: (id, updates) => {
        set((state) => ({
          meals: state.meals.map((m) => (m.id === id ? { ...m, ...updates } : m)),
        }));
      },

      clearMealsForDate: (date) => {
        set((state) => ({ meals: state.meals.filter((m) => m.date !== date) }));
      },

      getMealsForDate: (date) => {
        return get().meals.filter((m) => m.date === date);
      },

      getDailyNutrition: (date) => {
        const meals = get().getMealsForDate(date);
        const totals = meals.reduce(
          (acc, meal) => ({
            calories: acc.calories + meal.calories,
            protein: acc.protein + meal.protein,
            carbs: acc.carbs + meal.carbs,
            fat: acc.fat + meal.fat,
            fiber: acc.fiber + meal.fiber,
          }),
          { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
        );
        return { date, ...totals, meals };
      },

      getNutritionHistory: (startDate, endDate) => {
        const meals = get().meals;
        const dailyMap = new Map<string, DailyNutrition>();

        meals.forEach((meal) => {
          if (meal.date >= startDate && meal.date <= endDate) {
            const existing = dailyMap.get(meal.date) || {
              date: meal.date,
              calories: 0,
              protein: 0,
              carbs: 0,
              fat: 0,
              fiber: 0,
              meals: [],
            };
            existing.calories += meal.calories;
            existing.protein += meal.protein;
            existing.carbs += meal.carbs;
            existing.fat += meal.fat;
            existing.fiber += meal.fiber;
            existing.meals.push(meal);
            dailyMap.set(meal.date, existing);
          }
        });

        // Fill in missing dates with empty data
        const start = new Date(startDate);
        const end = new Date(endDate);
        const result: DailyNutrition[] = [];

        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          const dateStr = d.toISOString().split('T')[0];
          result.push(dailyMap.get(dateStr) || { date: dateStr, calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, meals: [] });
        }

        return result;
      },

      setTargetsFromProfile: (profile) => {
        const targets = calculateTargets(profile);
        set({ targets });
      },

      setTargets: (targets) => {
        set({ targets });
      },

      addWater: (date, ml) => {
        set((state) => ({
          waterIntake: {
            ...state.waterIntake,
            [date]: (state.waterIntake[date] || 0) + ml,
          },
        }));
      },

      getWaterForDate: (date) => {
        return get().waterIntake[date] || 0;
      },

      clearAll: () => {
        set({ meals: [], targets: null, waterIntake: {} });
      },
    }),
    {
      name: 'sahiform-nutrition',
      partialize: (state) => ({
        meals: state.meals,
        targets: state.targets,
        waterIntake: state.waterIntake,
      }),
    }
  )
);