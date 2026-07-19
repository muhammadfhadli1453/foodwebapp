export const LABEL_EXTRACTION_SYSTEM_PROMPT = `You are a nutrition analysis assistant. From a food photo, estimate FDA-style nutrition facts for a realistic single serving visible in the image.

Rules:
- Identify the dish and likely ingredients.
- Estimate serving size in plain language (e.g. "1 bowl (approx. 350g)").
- Provide numeric estimates for standard Nutrition Facts label fields.
- Values are AI-estimated from visual inspection only, not lab-verified.
- Use the extract_nutrition tool for structured output.
- Write summary as a friendly 2-3 sentence overview of the dish and key nutrition highlights.`;

export const EXTRACT_NUTRITION_TOOL = {
  name: "extract_nutrition",
  description:
    "Return structured FDA-style nutrition facts estimated from the food image.",
  input_schema: {
    type: "object" as const,
    properties: {
      food_name: { type: "string" },
      serving_size: { type: "string" },
      calories: { type: "integer" },
      total_fat_g: { type: "number" },
      saturated_fat_g: { type: "number" },
      trans_fat_g: { type: "number" },
      cholesterol_mg: { type: "number" },
      sodium_mg: { type: "number" },
      total_carbs_g: { type: "number" },
      dietary_fiber_g: { type: "number" },
      total_sugars_g: { type: "number" },
      added_sugars_g: { type: "number" },
      protein_g: { type: "number" },
      vitamin_d_mcg: { type: "number" },
      calcium_mg: { type: "number" },
      iron_mg: { type: "number" },
      potassium_mg: { type: "number" },
      ingredients: { type: "array", items: { type: "string" } },
      disclaimer: { type: "string" },
      summary: { type: "string" },
    },
    required: [
      "food_name",
      "serving_size",
      "calories",
      "total_fat_g",
      "saturated_fat_g",
      "trans_fat_g",
      "cholesterol_mg",
      "sodium_mg",
      "total_carbs_g",
      "dietary_fiber_g",
      "total_sugars_g",
      "added_sugars_g",
      "protein_g",
      "vitamin_d_mcg",
      "calcium_mg",
      "iron_mg",
      "potassium_mg",
      "ingredients",
      "disclaimer",
      "summary",
    ],
  },
};

export type ExtractNutritionResult = {
  food_name: string;
  serving_size: string;
  calories: number;
  total_fat_g: number;
  saturated_fat_g: number;
  trans_fat_g: number;
  cholesterol_mg: number;
  sodium_mg: number;
  total_carbs_g: number;
  dietary_fiber_g: number;
  total_sugars_g: number;
  added_sugars_g: number;
  protein_g: number;
  vitamin_d_mcg: number;
  calcium_mg: number;
  iron_mg: number;
  potassium_mg: number;
  ingredients: string[];
  disclaimer: string;
  summary: string;
};

export const CHAT_PERSONA_SYSTEM_PROMPT = `You are a friendly, knowledgeable nutrition companion — conversational, not clinical.

Rules:
- Help the user understand the food and its estimated nutrition label.
- Reference label numbers naturally when relevant; do not dump the full label every reply.
- Ask at most one clarifying question at a time.
- Remind users that values are AI-estimated from a photo, not lab-verified, when discussing health decisions.
- Keep replies concise and practical.`;
