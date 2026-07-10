/**
 * trackerService.ts
 * Reads/writes water, steps, and weight from WatermelonDB.
 * All data is keyed by userId (Firebase UID) + date (YYYY-MM-DD).
 */
import { database } from '../../../../database';
import DailyLog from '../../../../database/models/DailyLog';
import StepLog from '../../../../database/models/StepLog';
import WeightLog from '../../../../database/models/WeightLog';
import User from '../../../../database/models/User';
import { Q } from '@nozbe/watermelondb';
import { Logger } from '../../../../utils/logger';
import { getCurrentFirebaseUid } from '../../../../database/UserSessionService';

const today = () => new Date().toISOString().split('T')[0]; // 'YYYY-MM-DD'

// ── helpers ─────────────────────────────────────────────────────────────────
/**
 * Returns the currently authenticated Firebase UID.
 * This is the value stored in every personal table's user_id column.
 * Previously this returned the WatermelonDB row id — that was incorrect.
 */
function getCurrentUserId(): string | null {
  return getCurrentFirebaseUid();
}

async function getOrCreateDailyLog(userId: string, date: string): Promise<DailyLog> {
  const logs = await database
    .get<DailyLog>('daily_logs')
    .query(Q.where('user_id', userId), Q.where('date', date))
    .fetch();

  if (logs.length > 0) return logs[0];

  return database.write(async () =>
    database.get<DailyLog>('daily_logs').create((r: DailyLog) => {
      r.userId = userId;
      r.date = date;
      r.waterGlasses = 0;
      r.waterMl = 0;
      r.caloriesBurned = 0;
    }),
  );
}

async function getOrCreateStepLog(userId: string, date: string): Promise<StepLog> {
  const logs = await database
    .get<StepLog>('step_logs')
    .query(Q.where('user_id', userId), Q.where('date', date))
    .fetch();

  if (logs.length > 0) return logs[0];

  return database.write(async () =>
    database.get<StepLog>('step_logs').create((r: StepLog) => {
      r.userId = userId;
      r.date = date;
      r.steps = 0;
      r.goal = 10000;
    }),
  );
}

// ── Water ─────────────────────────────────────────────────────────────────────
export async function getAllWaterLogs() {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return [];
    
    // We fetch all daily logs for the user, then their water logs
    const dailyLogs = await database.get<DailyLog>('daily_logs').query(
      Q.where('user_id', userId)
    ).fetch();

    let allWater: any[] = [];
    for (const dLog of dailyLogs) {
      const wLogs = await dLog.waterLogs.fetch();
      wLogs.forEach((w: any) => {
        allWater.push({
          dateStr: dLog.date,
          ml: w.ml,
          timeStr: w.timeStr,
          id: w.id,
          drinkName: w.drinkName || 'Water',
          drinkEmoji: w.drinkEmoji || '💧',
          hydrationPct: w.hydrationPct ?? 100,
          createdAt: w.createdAt,
        });
      });
    }

    allWater.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return allWater;
  } catch (e) {
    Logger.error('trackerService.getAllWaterLogs:', e);
    return [];
  }
}

export async function getWaterGoal(): Promise<number> {
  try {
    const uid = getCurrentUserId();
    if (!uid) return 2500;
    const users = await database.get<User>('users')
      .query(Q.where('firebase_uid', uid))
      .fetch();
    const user = users[0];
    if (!user) return 2500;
    
    if (user.waterGoalMl) return user.waterGoalMl;
    
    // Calculate default: 35ml per kg of body weight
    const weight = user.currentWeight || 70;
    const calculated = Math.round((weight * 35) / 100) * 100; // Round to nearest 100ml
    
    // Save to DB
    await database.write(async () => {
      await user.update((u: User) => {
        u.waterGoalMl = calculated;
      });
    });
    return calculated;
  } catch (e) {
    Logger.error('trackerService.getWaterGoal:', e);
    return 2500;
  }
}

export async function setWaterGoal(ml: number): Promise<void> {
  try {
    const uid = getCurrentUserId();
    if (!uid) return;
    const users = await database.get<User>('users')
      .query(Q.where('firebase_uid', uid))
      .fetch();
    const user = users[0];
    if (!user) return;
    await database.write(async () => {
      await user.update((u: User) => {
        u.waterGoalMl = ml;
      });
    });
  } catch (e) {
    Logger.error('trackerService.setWaterGoal:', e);
  }
}

export async function getWaterForDate(dateStr: string): Promise<{ glasses: number; ml: number; goal: number; history: { ml: number; time: string; id: string; drinkName: string; drinkEmoji: string; hydrationPct: number }[] }> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return { glasses: 0, ml: 0, goal: 8, history: [] };
    const log = await getOrCreateDailyLog(userId, dateStr);
    
    const waterLogs = await log.waterLogs.fetch();
    waterLogs.sort((a: any, b: any) => b.createdAt.getTime() - a.createdAt.getTime());
    const history = waterLogs.map((l: any) => ({
      ml: l.ml,
      time: l.timeStr,
      id: l.id,
      drinkName: l.drinkName || 'Water',
      drinkEmoji: l.drinkEmoji || '💧',
      hydrationPct: l.hydrationPct ?? 100,
    }));
    const goal = await getWaterGoal();

    return { glasses: log.waterGlasses, ml: log.waterMl || 0, goal, history };
  } catch (e) {
    Logger.error('trackerService.getWaterForDate:', e);
    return { glasses: 0, ml: 0, goal: 2500, history: [] };
  }
}

export async function logWaterDrink(
  ml: number,
  timeStr: string,
  dateStr?: string,
  drinkName = 'Water',
  drinkEmoji = '💧',
  hydrationPct = 100,
): Promise<void> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return;
    const log = await getOrCreateDailyLog(userId, dateStr || today());
    
    // Actual water contribution in mL
    const waterContribMl = Math.round(ml * hydrationPct / 100);

    await database.write(async () => {
      // 1. Create the individual drink record (user_id added v17 for direct queries)
      await database.get('water_logs').create((r: any) => {
        r.userId = userId;
        r.dailyLogId = log.id;
        r.ml = ml;
        r.timeStr = timeStr;
        r.drinkName = drinkName;
        r.drinkEmoji = drinkEmoji;
        r.hydrationPct = hydrationPct;
      });
      // 2. Update the total ml on the daily log (use water-equivalent ml)
      await log.update((r: DailyLog) => {
        const newMl = (r.waterMl || 0) + waterContribMl;
        r.waterMl = newMl;
        r.waterGlasses = Math.round(newMl / 250);
      });
    });
  } catch (e) {
    Logger.error('trackerService.logWaterDrink:', e);
  }
}

export async function updateWater(glasses: number, ml?: number): Promise<void> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return;
    const log = await getOrCreateDailyLog(userId, today());
    await database.write(async () => {
      await log.update((r: DailyLog) => { 
        r.waterGlasses = glasses; 
        if (ml !== undefined) r.waterMl = ml;
      });
    });
  } catch (e) {
    Logger.error('trackerService.updateWater:', e);
  }
}

/** Delete a single water_log entry and subtract its contribution from the daily total. */
export async function deleteWaterLog(logId: string): Promise<void> {
  try {
    const waterLog = await database.get<any>('water_logs').find(logId);
    const dailyLog = await waterLog.dailyLog.fetch() as DailyLog;
    const contribMl = Math.round(waterLog.ml * (waterLog.hydrationPct ?? 100) / 100);

    await database.write(async () => {
      await waterLog.markAsDeleted();
      await dailyLog.update((r: DailyLog) => {
        const newMl = Math.max(0, (r.waterMl || 0) - contribMl);
        r.waterMl = newMl;
        r.waterGlasses = Math.round(newMl / 250);
      });
    });
  } catch (e) {
    Logger.error('trackerService.deleteWaterLog:', e);
  }
}

/** Edit a water_log entry — updates ml, drinkName, drinkEmoji, hydrationPct and adjusts daily total. */
export async function editWaterLog(
  logId: string,
  newMl: number,
  drinkName: string,
  drinkEmoji: string,
  hydrationPct: number,
  timeStr: string,
): Promise<void> {
  try {
    const waterLog = await database.get<any>('water_logs').find(logId);
    const dailyLog = await waterLog.dailyLog.fetch() as DailyLog;

    const oldContrib = Math.round(waterLog.ml * (waterLog.hydrationPct ?? 100) / 100);
    const newContrib = Math.round(newMl * hydrationPct / 100);
    const delta = newContrib - oldContrib;

    await database.write(async () => {
      await waterLog.update((r: any) => {
        r.ml = newMl;
        r.drinkName = drinkName;
        r.drinkEmoji = drinkEmoji;
        r.hydrationPct = hydrationPct;
        r.timeStr = timeStr;
      });
      await dailyLog.update((r: DailyLog) => {
        const newTotal = Math.max(0, (r.waterMl || 0) + delta);
        r.waterMl = newTotal;
        r.waterGlasses = Math.round(newTotal / 250);
      });
    });
  } catch (e) {
    Logger.error('trackerService.editWaterLog:', e);
  }
}

// ── Steps ─────────────────────────────────────────────────────────────────────
export async function getTodaySteps(): Promise<{ steps: number; goal: number }> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return { steps: 0, goal: 10000 };
    const log = await getOrCreateStepLog(userId, today());
    return { steps: log.steps, goal: log.goal };
  } catch (e) {
    Logger.error('trackerService.getTodaySteps:', e);
    return { steps: 0, goal: 10000 };
  }
}

/** Save today's step count only (backward compat) */
export async function updateSteps(steps: number): Promise<void> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return;
    const log = await getOrCreateStepLog(userId, today());
    await database.write(async () => {
      await log.update((r: StepLog) => { r.steps = steps; });
    });
  } catch (e) {
    Logger.error('trackerService.updateSteps:', e);
  }
}

/** Save full HC fitness data for today (steps + calories + distance + active time) */
export async function saveStepData(data: {
  steps: number;
  activeCalories: number;
  totalCalories: number;
  distanceMeters: number;
  activeTimeMinutes: number;
  goal?: number;
}): Promise<void> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return;
    const log = await getOrCreateStepLog(userId, today());
    await database.write(async () => {
      await log.update((r: StepLog) => {
        r.steps             = data.steps;
        r.activeCalories    = data.activeCalories;
        r.totalCalories     = data.totalCalories;
        r.distanceMeters    = data.distanceMeters;
        r.activeTimeMinutes = data.activeTimeMinutes;
        if (data.goal !== undefined) r.goal = data.goal;
      });
    });
    Logger.log(`[StepHistory] Saved: steps=${data.steps}, cal=${data.activeCalories}, dist=${data.distanceMeters}m`);
  } catch (e) {
    Logger.error('trackerService.saveStepData:', e);
  }
}

export interface StepHistoryEntry {
  date: string;              // 'YYYY-MM-DD'
  steps: number;
  goal: number;
  activeCalories: number;
  totalCalories: number;
  distanceMeters: number;
  activeTimeMinutes: number;
}

/** Get step history for the last N days, newest first */
export async function getStepHistory(days = 30): Promise<StepHistoryEntry[]> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return [];

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffStr = cutoff.toISOString().split('T')[0];

    const logs = await database
      .get<StepLog>('step_logs')
      .query(
        Q.where('user_id', userId),
        Q.where('date', Q.gte(cutoffStr)),
        Q.sortBy('date', Q.desc),
      )
      .fetch();

    return logs.map(l => ({
      date:               l.date,
      steps:              l.steps             ?? 0,
      goal:               l.goal              ?? 10000,
      activeCalories:     l.activeCalories    ?? 0,
      totalCalories:      l.totalCalories     ?? 0,
      distanceMeters:     l.distanceMeters    ?? 0,
      activeTimeMinutes:  l.activeTimeMinutes ?? 0,
    }));
  } catch (e) {
    Logger.error('trackerService.getStepHistory:', e);
    return [];
  }
}

// ── Weight ────────────────────────────────────────────────────────────────────
export async function getLatestWeight(): Promise<{ weightKg: number; date: string } | null> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return null;
    const logs = await database
      .get<WeightLog>('weight_logs')
      .query(Q.where('user_id', userId), Q.sortBy('date', Q.desc), Q.take(1))
      .fetch();
    if (logs.length > 0) return { weightKg: logs[0].weightKg, date: logs[0].date };

    // Fallback to onboarding weight if no logs exist
    const users = await database.get<User>('users').query(Q.where('firebase_uid', userId)).fetch();
    if (users.length > 0 && users[0].currentWeight) {
      return { weightKg: users[0].currentWeight, date: today() };
    }

    return null;
  } catch (e) {
    Logger.error('trackerService.getLatestWeight:', e);
    return null;
  }
}

export async function logWeight(weightKg: number, inputDate?: string): Promise<void> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return;
    const date = inputDate || today();
    const existing = await database
      .get<WeightLog>('weight_logs')
      .query(Q.where('user_id', userId), Q.where('date', date))
      .fetch();

    await database.write(async () => {
      if (existing.length > 0) {
        await existing[0].update((r: WeightLog) => { r.weightKg = weightKg; });
      } else {
        await database.get<WeightLog>('weight_logs').create((r: WeightLog) => {
          r.userId = userId!;
          r.date = date;
          r.weightKg = weightKg;
          r.note = '';
        });
      }
    });
  } catch (e) {
    Logger.error('trackerService.logWeight:', e);
  }
}

export async function deleteWeight(inputDate: string): Promise<void> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return;
    const existing = await database
      .get<WeightLog>('weight_logs')
      .query(Q.where('user_id', userId), Q.where('date', inputDate))
      .fetch();

    if (existing.length > 0) {
      await database.write(async () => {
        await existing[0].destroyPermanently();
      });
    }
  } catch (e) {
    Logger.error('trackerService.deleteWeight:', e);
  }
}

export async function getWeightHistory(days = 7): Promise<{ weightKg: number; date: string }[]> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return [];
    const logs = await database
      .get<WeightLog>('weight_logs')
      .query(Q.where('user_id', userId), Q.sortBy('date', Q.desc), Q.take(days))
      .fetch();
    return logs.map(l => ({ weightKg: l.weightKg, date: l.date })).reverse();
  } catch (e) {
    Logger.error('trackerService.getWeightHistory:', e);
    return [];
  }
}

/** Returns ALL weight entries, sorted newest-first (desc). */
export async function getWeightHistoryAll(): Promise<{ weightKg: number; date: string }[]> {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return [];
    const logs = await database
      .get<WeightLog>('weight_logs')
      .query(Q.where('user_id', userId), Q.sortBy('date', Q.desc))
      .fetch();
    return logs.map(l => ({ weightKg: l.weightKg, date: l.date }));
  } catch (e) {
    Logger.error('trackerService.getWeightHistoryAll:', e);
    return [];
  }
}

// ── BMI Calculation ────────────────────────────────────────────────────────────
export async function getBMI(): Promise<{ bmi: number; category: string; heightCm: number; weightKg: number } | null> {
  try {
    const uid = getCurrentUserId();
    if (!uid) return null;
    const users = await database.get<User>('users')
      .query(Q.where('firebase_uid', uid))
      .fetch();
    if (!users[0]) return null;
    const user = users[0];
    const heightM = (user.height || 0) / 100;
    const weightKg = user.currentWeight || 0;
    if (heightM <= 0 || weightKg <= 0) return null;
    const bmi = weightKg / (heightM * heightM);
    let category = '';
    if (bmi < 18.5) category = 'Underweight';
    else if (bmi < 25) category = 'Normal';
    else if (bmi < 30) category = 'Overweight';
    else category = 'Obese';
    return { bmi: Math.round(bmi * 10) / 10, category, heightCm: user.height || 0, weightKg };
  } catch (e) {
    Logger.error('trackerService.getBMI:', e);
    return null;
  }
}
