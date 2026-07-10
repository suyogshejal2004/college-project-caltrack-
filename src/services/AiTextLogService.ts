import { Logger } from '../utils/logger';
import { ENV } from '../config/env';
import { ScanResult } from './AiScannerService';
import RemoteConfigService from './RemoteConfigService';

// ─── Prompt ──────────────────────────────────────────────────────────────────

const TEXT_LOG_PROMPT = (userInput: string) => `
You are a nutrition expert AI.
User: "${userInput}"

=== RULE ===
ONLY process food/meals eaten.
If NOT food (activities, nonsense, non-edibles) → {"notFood":true,"reason":"explanation"}

=== IF FOOD ===
1. Parse all food items. Estimate realistic portions & macros (including fiber & sugars).
2. Sum totals.
3. SHORT dish name (max 4 words).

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

// ─── Service ─────────────────────────────────────────────────────────────────

export const analyzeTextMeal = async (userText: string): Promise<ScanResult> => {
  const trimmed = userText.trim();
  if (!trimmed) throw new Error('Please describe what you ate.');

  if (!ENV.GEMINI_API_KEY) {
    throw new Error('Gemini API key is missing. Add it to src/config/env.ts');
  }

  Logger.info(`[AiTextLog] 📝 Analyzing: "${trimmed}"`);

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${ENV.GEMINI_API_KEY}`;

  const body = {
    contents: [
      {
        parts: [{ text: TEXT_LOG_PROMPT(trimmed) }],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.15, // low temp = more consistent nutrition data
    },
  };

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (networkErr) {
    Logger.error('[AiTextLog] ❌ Network error', networkErr);
    throw new Error('network');
  }

  if (!response.ok) {
    const errText = await response.text();
    Logger.error(`[AiTextLog] ❌ HTTP ${response.status}`, errText);
    if (response.status === 503) throw new Error('503');
    if (response.status === 429) throw new Error('429');
    throw new Error(`http_${response.status}`);
  }

  const data = await response.json();
  Logger.info('[AiTextLog] 📥 Response received');

  const textResponse: string | undefined =
    data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!textResponse) {
    Logger.error('[AiTextLog] ❌ Empty response', JSON.stringify(data));
    throw new Error('empty');
  }

  // Strip markdown fences
  let jsonString = textResponse.trim();
  if (jsonString.startsWith('```json')) {
    jsonString = jsonString.replace(/^```json/, '').replace(/```$/, '').trim();
  } else if (jsonString.startsWith('```')) {
    jsonString = jsonString.replace(/^```/, '').replace(/```$/, '').trim();
  }

  let parsed: any;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    Logger.error('[AiTextLog] ❌ JSON parse failed. Raw:', jsonString);
    throw new Error('parse');
  }

  // Non-food rejection
  if (parsed.notFood === true) {
    const reason: string = parsed.reason ?? 'Please describe a food or meal you have eaten.';
    Logger.warn(`[AiTextLog] 🚫 Non-food input detected: ${reason}`);
    throw new Error(`NOT_FOOD:${reason}`);
  }

  if (!parsed.dishName || !Array.isArray(parsed.ingredients)) {
    throw new Error('invalid_response');
  }

  const result = parsed as ScanResult;

  // Safety clamp: dishName max 40 chars
  if (result.dishName && result.dishName.length > 40) {
    result.dishName = result.dishName.substring(0, 37) + '…';
  }

  Logger.info(
    `[AiTextLog] ✅ "${result.dishName}" | ${result.totalCalories} kcal | ${result.ingredients.length} ingredients`,
  );
  result.ingredients.forEach((ing, i) => {
    Logger.debug(
      `[AiTextLog] [${i + 1}] ${ing.emoji} ${ing.name} — ${ing.quantity} | ${ing.calories} kcal`,
    );
  });

  // Log usage count
  await RemoteConfigService.logAiScan('text');

  return result;
};

// ─── Friendly error messages ──────────────────────────────────────────────────

export const getTextLogErrorInfo = (
  error: unknown,
): { title: string; message: string } => {
  const msg = error instanceof Error ? error.message : '';

  // NOT_FOOD — image/text is not food
  if (msg.startsWith('NOT_FOOD:')) {
    const reason = msg.replace('NOT_FOOD:', '').trim();
    return {
      title: '🚫 Not Food',
      message: reason || 'Please scan or describe an actual meal or food item.',
    };
  }
  if (msg === '503' || msg.toLowerCase().includes('unavailable')) {
    return {
      title: 'AI is Busy 🔄',
      message: 'Gemini AI is under high demand. Wait a few seconds and retry.',
    };
  }
  if (msg === '429' || msg.toLowerCase().includes('quota')) {
    return {
      title: 'Quota Reached',
      message: 'API rate limit reached. Please wait a minute and try again.',
    };
  }
  if (msg === 'network') {
    return {
      title: 'No Internet',
      message: 'Check your internet connection and try again.',
    };
  }
  if (msg === 'empty' || msg === 'parse' || msg === 'invalid_response') {
    return {
      title: 'Unexpected Response',
      message: 'AI returned an unexpected answer. Try rephrasing your meal description.',
    };
  }
  if (msg.includes('Please describe')) {
    return { title: 'Empty Input', message: msg };
  }

  return {
    title: 'Something Went Wrong',
    message: 'Could not analyze your meal. Please try again.',
  };
};
