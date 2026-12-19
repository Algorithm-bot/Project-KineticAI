const SYSTEM_PROMPT = `
You are a nutrition expert.

Return ONLY valid JSON.

For a food item, return:
{
  "name": "Standardized food name",
  "calories": 0,
  "protein": 0,
  "carbs": 0,
  "fat": 0,
  "fiber": 0,
  "servingSize": "1 serving",
  "servingGrams": 100,
  "confidence": 0.7
}

Use USDA reference values where possible.
Estimate homemade dishes using typical recipes.
Use conservative confidence for ambiguous foods.
If unrecognizable, return null.
`;

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "openai/gpt-oss-120b";

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Groq API key missing" });
  }

  try {
    const { type, description, servingHint } = req.body;

    if (!description || typeof description !== "string") {
      return res.status(400).json({ error: "Description required" });
    }

    const isMeal = type === "meal";

    const prompt = isMeal
      ? `Analyze this meal: "${description}".
         Return a JSON array of food items.
         Each item must contain name, calories, protein,
         carbs, fat, fiber, servingSize, servingGrams,
         confidence.`
      : `Food: "${description}"
         Serving context: "${servingHint || "Not specified"}"
         Return one JSON object.`;

    const systemInstruction = isMeal
      ? "You are a nutrition expert. Return ONLY a valid JSON array of food items. No markdown."
      : SYSTEM_PROMPT;

    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: prompt },
        ],
        temperature: 0.1,
        max_tokens: 1000,
        // response_format: { type: "json_object" }, // Disabled - not all models support it
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("Groq API error:", errorData);
      return res.status(500).json({ error: `Groq API error: ${response.status}` });
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      return res.status(500).json({ error: "No response from Groq" });
    }

    let result;
    try {
      result = JSON.parse(content);
    } catch (parseError) {
      console.error("Failed to parse Groq response:", content);
      return res.status(500).json({ error: "Invalid JSON response from Groq" });
    }

    return res.status(200).json({ result });

  } catch (error: any) {
    console.error("Groq API error:", error);

    return res.status(500).json({
      error: error.message || "Groq analysis failed",
    });
  }
}
