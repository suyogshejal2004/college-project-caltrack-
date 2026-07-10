import { Logger } from '../../../utils/logger';
import { ENV } from '../../../config/env';
import RemoteConfigService from '../../../services/RemoteConfigService';
import activitiesData from '../../../assets/activities.json';
import { ActivityItem } from './activityLocalService';

export interface AiActivityScanResult {
  notActivity: boolean;
  reason?: string;
  activityId?: string;
  durationMinutes?: number;
  activityItem?: ActivityItem;
}

export interface AiWeeklyRoutineResult {
  notRoutine: boolean;
  reason?: string;
  activities: {
    day_of_week: string;
    activities: {
      activity_id: string;
      name: string;
      emoji: string;
      duration_minutes: number;
      calories_burned: number;
    }[];
  }[];
}

export interface AiProBroTipsResult {
  notPhysique: boolean;
  reason?: string;
  tips: string[];
}

export interface AiCompareProgressResult {
  notPhysique: boolean;
  reason?: string;
  comparison: string;
  tips: string[];
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface RawActivity {
  id: string;
  name: string;
  emoji: string;
  met: number;
  category: string;
  searchTerms?: string[];
  tags?: string[];
  is_verified?: boolean;
}

const ALL_ACTIVITIES: RawActivity[] = activitiesData.activities as RawActivity[];

// ─── Step 1: Extract Duration Locally ────────────────────────────────────────
// Handles: "30 min", "1.5 hours", "45 minutes", "an hour", "half an hour", etc.

const extractDurationMinutes = (text: string): number | null => {
  const t = text.toLowerCase();

  // "half an hour" / "half hour"
  if (/half[\s-]+(an\s+)?hour/.test(t)) return 30;
  // "an hour" / "a hour"
  if (/\ban?\s+hour\b/.test(t)) return 60;

  // "X.X hours" / "X hrs"
  const hoursMatch = t.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)/);
  if (hoursMatch) return Math.round(parseFloat(hoursMatch[1]) * 60);

  // "X min" / "X minutes"
  const minsMatch = t.match(/(\d+)\s*(?:minutes?|mins?)/);
  if (minsMatch) return parseInt(minsMatch[1], 10);

  return null;
};

// ─── Step 2: Local Keyword Matching ──────────────────────────────────────────
// Returns activities sorted by match score (0–100).

const scoreActivity = (activity: RawActivity, query: string): number => {
  const q = query.toLowerCase();
  const nameLower = activity.name.toLowerCase();

  // Exact name match
  if (nameLower === q) return 100;
  // Name contains query
  if (nameLower.includes(q)) return 85;
  // Query contains first word of the id (e.g. "running" in "running_fast")
  const idRoot = activity.id.split('_')[0];
  if (q.includes(idRoot)) return 75;

  // Search terms from JSON (e.g. ["jogging", "light run", "slow run"])
  for (const term of (activity.searchTerms || [])) {
    if (q.includes(term.toLowerCase()) || term.toLowerCase().includes(q)) return 80;
  }

  return 0;
};

const localMatch = (query: string): { activity: RawActivity; score: number }[] => {
  return ALL_ACTIVITIES
    .map(a => ({ activity: a, score: scoreActivity(a, query) }))
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score);
};

// ─── Step 3: AI Shortlist Prompt ─────────────────────────────────────────────
// Only called for ambiguous inputs. Sends compact list (name+id only).

const buildShortlist = (query: string): RawActivity[] => {
  // Score all, take top 8 — still send name+id only
  const scored = ALL_ACTIVITIES
    .map(a => ({ activity: a, score: scoreActivity(a, query) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  // If top score is 0, send all (but still compact)
  return scored.map(r => r.activity);
};

const ACTIVITY_PROMPT = (userInput: string, shortlist: RawActivity[]) => {
  const compactList = shortlist.map(a => ({ id: a.id, name: a.name }));
  return `You are a fitness tracker assistant.

User says: "${userInput}"

RULE 1 — If this is NOT an activity (food, random text, etc), return:
{"notActivity": true, "reason": "brief reason"}

RULE 2 — Match to one of these activities (use exact id):
${JSON.stringify(compactList)}

RULE 3 — Extract duration in minutes. Default 30 if not mentioned.

Return ONLY raw JSON, no markdown:
{"notActivity": false, "activityId": "<id from list>", "durationMinutes": <number>}`;
};

// ─── Gemini API Call ──────────────────────────────────────────────────────────

const callGemini = async (userInput: string, shortlist: RawActivity[]): Promise<AiActivityScanResult> => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${ENV.GEMINI_API_KEY}`;

  const body = {
    contents: [{ parts: [{ text: ACTIVITY_PROMPT(userInput, shortlist) }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1,
      topK: 1,
      topP: 0.1,
    },
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    Logger.error('[AiActivityLog] API Error:', errorText);
    throw new Error(`Gemini API error (${response.status})`);
  }

  const data = await response.json();
  const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!responseText) throw new Error('Empty response from AI.');

  return JSON.parse(responseText) as AiActivityScanResult;
};

// ─── Hydrate Result ───────────────────────────────────────────────────────────

const hydrateResult = (
  result: AiActivityScanResult,
  durationOverride?: number | null,
): AiActivityScanResult => {
  if (result.notActivity) return result;

  // Duration: prefer locally extracted, then AI's, then default 30
  result.durationMinutes =
    durationOverride ??
    (result.durationMinutes && result.durationMinutes > 0 ? result.durationMinutes : 30);

  if (result.activityId) {
    const matched = ALL_ACTIVITIES.find(a => a.id === result.activityId);
    if (matched) {
      result.activityItem = {
        ...matched,
        searchTerms: matched.searchTerms ?? [],
        tags: matched.tags ?? ['ai_scanned'],
        is_verified: matched.is_verified ?? true,
      } as ActivityItem;
    } else {
      // AI returned an id not in our list — reject gracefully
      Logger.warn('[AiActivityLog] AI returned unknown activityId:', result.activityId);
      return { notActivity: true, reason: 'Could not match to a known activity. Please try a different description.' };
    }
  }

  return result;
};

// ─── Public API ───────────────────────────────────────────────────────────────

export const analyzeTextActivity = async (userText: string): Promise<AiActivityScanResult> => {
  const trimmed = userText.trim();
  if (!trimmed) throw new Error('Please describe your activity.');

  Logger.info(`[AiActivityLog] 🏃 Analyzing: "${trimmed}"`);

  // ── Step 1: Extract duration locally (regex, zero network cost)
  const localDuration = extractDurationMinutes(trimmed);

  // ── Step 2: Local keyword match
  const localResults = localMatch(trimmed);
  const topMatch = localResults[0];

  if (topMatch && topMatch.score >= 75) {
    // High-confidence local match — NO Gemini call needed
    Logger.info(`[AiActivityLog] ✅ Local match: "${topMatch.activity.name}" (score: ${topMatch.score})`);
    
    // Log usage count (even if local, it's the AI feature)
    await RemoteConfigService.logAiScan('activity');
    
    return hydrateResult(
      { notActivity: false, activityId: topMatch.activity.id },
      localDuration,
    );
  }

  // ── Step 3: Ambiguous — use Gemini with compact shortlist only
  if (!ENV.GEMINI_API_KEY) {
    throw new Error('Gemini API key is missing. Add it to src/config/env.ts');
  }

  Logger.info('[AiActivityLog] 🤖 Falling back to Gemini (ambiguous input)...');
  const shortlist = buildShortlist(trimmed);

  try {
    const aiResult = await callGemini(trimmed, shortlist);
    Logger.info('[AiActivityLog] ✅ Gemini result:', aiResult);
    
    // Log usage count
    await RemoteConfigService.logAiScan('activity');
    
    return hydrateResult(aiResult, localDuration);
  } catch (error: any) {
    Logger.error('[AiActivityLog] Gemini failed:', error);
    throw new Error('Could not understand activity. Please try again.');
  }
};

// ─── Image AI Calls for Coach ──────────────────────────────────────────────────

const ROUTINE_PROMPT = `
You are a fitness tracker assistant. Analyze this image of a workout plan.
RULE 1: If it's NOT a workout plan, return: {"notRoutine": true, "reason": "Not a workout plan"}
RULE 2: Extract the exercises grouped by day of the week ('Monday', 'Tuesday', etc.).
RULE 3: Try your best to map them to realistic duration (in minutes) and calories burned (based on average human effort).
RULE 4: Make up a sensible activity_id (like 'act_chest_press') and emoji if you can't find one.

Return ONLY raw JSON, no markdown:
{
  "notRoutine": false,
  "activities": [
    {
      "day_of_week": "Monday",
      "activities": [
        { "activity_id": "act_bench", "name": "Bench Press", "emoji": "🏋️", "duration_minutes": 30, "calories_burned": 150 }
      ]
    }
  ]
}
`;

export const extractWeeklyRoutineFromImage = async (base64Image: string): Promise<AiWeeklyRoutineResult> => {
  if (!ENV.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY missing');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${ENV.GEMINI_API_KEY}`;
  const body = {
    contents: [
      {
        parts: [
          { text: ROUTINE_PROMPT },
          { inlineData: { mimeType: 'image/jpeg', data: base64Image } }
        ]
      }
    ],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) throw new Error('Gemini API error');

  const data = await response.json();
  const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!textResponse) throw new Error('Empty response');

  let jsonString = textResponse.trim().replace(/^```json/, '').replace(/```$/, '').trim();
  return JSON.parse(jsonString) as AiWeeklyRoutineResult;
};

const PRO_BRO_PROMPT = `
You are a professional bodybuilding and fitness coach.
The user is showing you their physique progress or gym photo.
RULE 1: If it's NOT a person or gym related, return {"notPhysique": true, "reason": "Not a physique photo"}.
RULE 2: Give 3 highly motivating, actionable, and positive 'pro bro' tips about their physique, form, or general fitness.
NOTE: Do not give medical advice. Keep it entirely fitness motivation.

Return ONLY raw JSON, no markdown:
{
  "notPhysique": false,
  "tips": [
    "Your shoulder definition is popping! Keep hitting those lateral raises.",
    "Make sure you're getting enough protein to fuel that chest growth."
  ]
}
`;

export const getProBroTipsFromImage = async (base64Image: string): Promise<AiProBroTipsResult> => {
  if (!ENV.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY missing');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${ENV.GEMINI_API_KEY}`;
  const body = {
    contents: [
      {
        parts: [
          { text: PRO_BRO_PROMPT },
          { inlineData: { mimeType: 'image/jpeg', data: base64Image } }
        ]
      }
    ],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.7 },
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) throw new Error('Gemini API error');

  const data = await response.json();
  const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!textResponse) throw new Error('Empty response');

  let jsonString = textResponse.trim().replace(/^```json/, '').replace(/```$/, '').trim();
  return JSON.parse(jsonString) as AiProBroTipsResult;
};

const COMPARE_PROMPT = `
You are a professional bodybuilding and fitness coach.
The user is showing you two physique photos (a 'Before' and an 'After').
RULE 1: If either image is NOT a person or gym related, return {"notPhysique": true, "reason": "Not a physique photo"}.
RULE 2: Provide a motivational 'comparison' text highlighting visible improvements (e.g. "Your lats have noticeably widened...").
RULE 3: Provide 3 'tips' for what to focus on next based on their current physique.

Return ONLY raw JSON, no markdown:
{
  "notPhysique": false,
  "comparison": "Your delts have definitely rounded out more and your core looks tighter!",
  "tips": [
    "Keep up the heavy rows for back thickness.",
    "Try adding some incline dumbbell press for upper chest."
  ]
}
`;

export const compareProgressPhotos = async (base64Image1: string, base64Image2: string): Promise<AiCompareProgressResult> => {
  if (!ENV.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY missing');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${ENV.GEMINI_API_KEY}`;
  const body = {
    contents: [
      {
        parts: [
          { text: COMPARE_PROMPT },
          { inlineData: { mimeType: 'image/jpeg', data: base64Image1 } },
          { inlineData: { mimeType: 'image/jpeg', data: base64Image2 } }
        ]
      }
    ],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.7 },
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) throw new Error('Gemini API error');

  const data = await response.json();
  const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!textResponse) throw new Error('Empty response');

  let jsonString = textResponse.trim().replace(/^```json/, '').replace(/```$/, '').trim();
  return JSON.parse(jsonString) as AiCompareProgressResult;
};
