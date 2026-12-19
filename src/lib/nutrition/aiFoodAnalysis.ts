
export interface AIFoodAnalysisResult {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  servingSize: string;
  servingGrams: number;
  confidence: number;
}

export interface AIAnalysisError {
  message: string;
  code?: string;
}

async function callGeminiAPI(
  type: "food" | "meal",
  description: string,
  servingHint?: string
) {
  try {
    const response = await fetch("/api/analyze-food", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type,
        description,
        servingHint,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `API error: ${response.status}`);
    }

    return data.result;
  } catch (error) {
    console.error("Gemini request failed:", error);
    throw error;
  }
}

export async function analyzeFoodWithAI(
  foodDescription: string,
  servingHint?: string
): Promise<AIFoodAnalysisResult | AIAnalysisError | null> {
  try {
    const result = await callGeminiAPI(
      "food",
      foodDescription,
      servingHint
    );

    if (!result) return null;

    if (!result.name || typeof result.calories !== "number") {
      return {
        message: "AI returned incomplete nutritional data.",
        code: "INVALID_STRUCTURE",
      };
    }

    return {
      name: result.name,
      calories: Math.round(result.calories),
      protein: Number(result.protein),
      carbs: Number(result.carbs),
      fat: Number(result.fat),
      fiber: Number(result.fiber),
      servingSize: result.servingSize || "1 serving",
      servingGrams: result.servingGrams || 100,
      confidence: Math.max(
        0,
        Math.min(1, result.confidence ?? 0.7)
      ),
    };
  } catch (error: any) {
    return {
      message: error.message || "Food analysis failed.",
      code: "API_ERROR",
    };
  }
}

export async function analyzeMealWithAI(
  mealDescription: string
): Promise<AIFoodAnalysisResult[] | null> {
  try {
    const result = await callGeminiAPI("meal", mealDescription);

    if (!Array.isArray(result)) return null;

    return result
      .filter(
        (item: any) =>
          item.name && typeof item.calories === "number"
      )
      .map((item: any) => ({
        name: item.name,
        calories: Math.round(item.calories),
        protein: Number(item.protein),
        carbs: Number(item.carbs),
        fat: Number(item.fat),
        fiber: Number(item.fiber),
        servingSize: item.servingSize || "1 serving",
        servingGrams: item.servingGrams || 100,
        confidence: Math.max(
          0,
          Math.min(1, item.confidence ?? 0.7)
        ),
      }));
  } catch (error) {
    console.error("Meal analysis failed:", error);
    return null;
  }
}
