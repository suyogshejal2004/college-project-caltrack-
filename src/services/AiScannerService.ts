import { Logger } from '../utils/logger';
import { ENV } from '../config/env';
import RemoteConfigService from './RemoteConfigService';

// ─── Response Types ─────────────────────────────────────────────────────────

export interface ScannedIngredient {
  name: string;
  emoji: string;
  quantity: string;   // human-readable e.g. "1 cup", "50g"
  grams: number;      // numeric grams for the quantity
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugars: number;
}

export interface ScanResult {
  dishName: string;
  dishEmoji: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFiber: number;
  totalSugars: number;
  ingredients: ScannedIngredient[];
}

// ─── Prompt ──────────────────────────────────────────────────────────────────

const PROMPT = `
You are a nutrition expert AI for a calorie tracker.

=== RULE ===
ONLY analyze FOOD/DRINKS a person eats.
REFUSE (notFood:true) for: screens, documents, people, non-edibles.

STEP 1: Is this a photo of food?
NO → {"notFood":true,"reason":"explanation"}
YES → STEP 2

STEP 2: Analyze food:
1. SHORT dish name (max 4 words).
2. List visible ingredients with realistic portion sizes & macros (including fiber & sugars).
3. Sum totals. totalCalories must equal sum of ingredient calories.

Return ONLY raw JSON (no markdown):
If NOT food → {"notFood":true,"reason":"..."}
If food →
{
  "notFood": false,
  "dishName": "...",
  "dishEmoji": "🥘",
  "totalCalories": 0,
  "totalProtein": 0,
  "totalCarbs": 0,
  "totalFat": 0,
  "totalFiber": 0,
  "totalSugars": 0,
  "ingredients": [{
    "name": "...",
    "emoji": "...",
    "quantity": "...",
    "grams": 0,
    "calories": 0,
    "protein": 0,
    "carbs": 0,
    "fat": 0,
    "fiber": 0,
    "sugars": 0
  }]
}
`;

// ─── API Call ─────────────────────────────────────────────────────────────────

export const analyzeFoodImage = async (base64Image: string): Promise<ScanResult> => {
  if (!ENV.GEMINI_API_KEY) {
    throw new Error('[AiScanner] GEMINI_API_KEY is missing in src/config/env.ts');
  }

  const imageSizeKB = Math.round((base64Image.length * 3) / 4 / 1024);
  Logger.info(`[AiScanner] 📤 Sending image to Gemini | size: ~${imageSizeKB} KB`);

  // const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${ENV.GEMINI_API_KEY}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key=${ENV.GEMINI_API_KEY}`;
  const body = {
    contents: [
      {
        parts: [
          { text: PROMPT },
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Image,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1, // very low for consistent, deterministic food detection
    },
  };

  Logger.info(`[AiScanner] 🌐 POST ${url.split('?')[0]}`);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (networkErr) {
    Logger.error('[AiScanner] ❌ Network error', networkErr);
    throw new Error('Network error. Check your internet connection.');
  }

  if (!response.ok) {
    const errText = await response.text();
    Logger.error(`[AiScanner] ❌ HTTP ${response.status}`, errText);
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json();
  Logger.info('[AiScanner] 📥 Raw Gemini response received');
  Logger.debug('[AiScanner] Full response:', JSON.stringify(data, null, 2));

  const textResponse: string | undefined =
    data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!textResponse) {
    Logger.error('[AiScanner] ❌ No text in response', JSON.stringify(data));
    throw new Error('AI returned an empty response.');
  }

  // Strip markdown fences if any
  let jsonString = textResponse.trim();
  if (jsonString.startsWith('```json')) {
    jsonString = jsonString.replace(/^```json/, '').replace(/```$/, '').trim();
  } else if (jsonString.startsWith('```')) {
    jsonString = jsonString.replace(/^```/, '').replace(/```$/, '').trim();
  }

  Logger.info('[AiScanner] 🧩 Parsing JSON response...');

  let parsed: any;
  try {
    parsed = JSON.parse(jsonString);
  } catch (parseErr) {
    Logger.error('[AiScanner] ❌ JSON parse failed', parseErr, '\nRaw:', jsonString);
    throw new Error('AI response was not valid JSON.');
  }

  // ── Non-food rejection ────────────────────────────────────────────────────
  if (parsed.notFood === true) {
    const reason: string = parsed.reason ?? 'This does not appear to be a food photo.';
    Logger.warn(`[AiScanner] 🚫 Non-food detected: ${reason}`);
    throw new Error(`NOT_FOOD:${reason}`);
  }

  const result = parsed as ScanResult;

  // Safety clamp: dishName max 40 chars
  if (result.dishName && result.dishName.length > 40) {
    result.dishName = result.dishName.substring(0, 37) + '…';
  }

  Logger.info(
    `[AiScanner] ✅ Parsed: "${result.dishName}" | ${result.totalCalories} kcal | ${result.ingredients?.length ?? 0} ingredients`,
  );
  result.ingredients?.forEach((ing, i) => {
    Logger.debug(`[AiScanner]   [${i + 1}] ${ing.emoji} ${ing.name} — ${ing.quantity} (${ing.grams}g) | ${ing.calories} kcal | P:${ing.protein}g C:${ing.carbs}g F:${ing.fat}g`);
  });

  // Log usage count
  await RemoteConfigService.logAiScan('camera');

  return result;
};
