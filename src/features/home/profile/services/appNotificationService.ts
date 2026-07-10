/**
 * appNotificationService.ts
 *
 * Smart local scheduled notifications for meal reminders and dynamic daily summaries.
 *
 * Architecture:
 * - Stable notification IDs: 'meal_breakfast', 'meal_lunch', 'meal_dinner', 'daily_summary'
 * - Timezone-resilient: call syncAppReminders() on every app foreground via AppState
 * - Dynamic summary: queries WatermelonDB for today's data and builds context-aware text
 */
import notifee, {
  TriggerType,
  RepeatFrequency,
  AndroidImportance,
} from '@notifee/react-native';
import { database } from '../../../../database';
import DailyLog from '../../../../database/models/DailyLog';
import FoodLog from '../../../../database/models/FoodLog';
import User from '../../../../database/models/User';
import { Q } from '@nozbe/watermelondb';
import auth from '@react-native-firebase/auth';
import { Logger } from '../../../../utils/logger';

// ── Stable notification IDs ─────────────────────────────────────────────────
const IDS = {
  BREAKFAST: 'meal_breakfast',
  LUNCH: 'meal_lunch',
  DINNER: 'meal_dinner',
  SUMMARY: 'daily_summary',
} as const;

// ── Default schedule times (hours, minutes) ─────────────────────────────────
const SCHEDULE = {
  BREAKFAST: { h: 9, m: 0 },
  LUNCH: { h: 13, m: 30 },
  DINNER: { h: 20, m: 0 },
  SUMMARY: { h: 21, m: 30 },
} as const;

// ── Channel ─────────────────────────────────────────────────────────────────
const CHANNEL_ID = 'caltrack_meal_reminders';

const ensureChannel = async () => {
  await notifee.createChannel({
    id: CHANNEL_ID,
    name: 'Meal & Summary Reminders',
    importance: AndroidImportance.HIGH,
    vibration: true,
    sound: 'default',
  });
};

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Build a trigger timestamp for today at hh:mm. If already passed, schedule for tomorrow. */
function buildTriggerTimestamp(h: number, m: number): number {
  const now = new Date();
  const target = new Date();
  target.setHours(h, m, 0, 0);

  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
}

/** Schedule a single repeating-daily notification with a stable ID. */
async function scheduleDailyNotification(
  id: string,
  title: string,
  body: string,
  h: number,
  m: number,
) {
  await notifee.createTriggerNotification(
    {
      id,
      title,
      body,
      android: {
        channelId: CHANNEL_ID,
        pressAction: { id: 'default' },
        smallIcon: 'ic_launcher',
        importance: AndroidImportance.HIGH,
      },
    },
    {
      type: TriggerType.TIMESTAMP,
      timestamp: buildTriggerTimestamp(h, m),
      repeatFrequency: RepeatFrequency.DAILY,
      alarmManager: { allowWhileIdle: true },
    },
  );
}

// ── Smart Summary Builder ───────────────────────────────────────────────────

interface TodaySnapshot {
  caloriesEaten: number;
  targetCalories: number;
  waterMl: number;
  waterGoalMl: number;
  breakfastLogged: boolean;
  lunchLogged: boolean;
  dinnerLogged: boolean;
}

async function getTodaySnapshot(): Promise<TodaySnapshot> {
  const uid = auth().currentUser?.uid ?? '';
  const todayStr = new Date().toISOString().split('T')[0];

  // Defaults
  const result: TodaySnapshot = {
    caloriesEaten: 0,
    targetCalories: 2000,
    waterMl: 0,
    waterGoalMl: 2500,
    breakfastLogged: false,
    lunchLogged: false,
    dinnerLogged: false,
  };

  try {
    // Get user targets
    const users = await database.collections
      .get<User>('users')
      .query(Q.where('firebase_uid', uid))
      .fetch();
    if (users[0]) {
      result.targetCalories = users[0].dailyCalories || 2000;
      result.waterGoalMl = users[0].waterGoalMl || 2500;
    }

    // Get today's daily log
    const dailyLogs = await database.collections
      .get<DailyLog>('daily_logs')
      .query(Q.where('user_id', uid), Q.where('date', todayStr))
      .fetch();

    if (dailyLogs.length === 0) return result;
    const dailyLog = dailyLogs[0];
    result.waterMl = dailyLog.waterMl || 0;

    // Get food logs for today
    const foodLogs = await database.collections
      .get<FoodLog>('food_logs')
      .query(Q.where('daily_log_id', dailyLog.id))
      .fetch();

    foodLogs.forEach(fl => {
      result.caloriesEaten += fl.calories || 0;
      const mt = (fl.mealType || '').toLowerCase();
      if (mt === 'breakfast') result.breakfastLogged = true;
      if (mt === 'lunch') result.lunchLogged = true;
      if (mt === 'dinner') result.dinnerLogged = true;
    });
  } catch (e) {
    Logger.error('[AppNotif] getTodaySnapshot error:', e);
  }

  return result;
}

function buildSmartSummary(snap: TodaySnapshot): { title: string; body: string } {
  const caloriesDiff = snap.targetCalories - snap.caloriesEaten;
  const waterLiters = (snap.waterMl / 1000).toFixed(1);
  const waterGoalLiters = (snap.waterGoalMl / 1000).toFixed(1);

  // ── Priority 1: User logged nothing at all ──
  if (snap.caloriesEaten === 0 && snap.waterMl === 0) {
    return {
      title: '📊 Daily Wrap-up',
      body: "You didn't log any meals or water today. Even a quick log helps build your streak! 💪",
    };
  }

  // ── Priority 2: Missed meals ──
  const missedMeals: string[] = [];
  if (!snap.breakfastLogged) missedMeals.push('Breakfast');
  if (!snap.lunchLogged) missedMeals.push('Lunch');
  if (!snap.dinnerLogged) missedMeals.push('Dinner');

  if (missedMeals.length >= 2) {
    return {
      title: '📊 Daily Wrap-up',
      body: `You missed logging ${missedMeals.join(' & ')} today. Log them now before you forget!`,
    };
  }

  // ── Priority 3: Low water intake ──
  if (snap.waterMl < snap.waterGoalMl * 0.5) {
    return {
      title: '📊 Daily Wrap-up',
      body: `You only drank ${waterLiters}L out of ${waterGoalLiters}L today. Grab a glass before bed! 💧`,
    };
  }

  // ── Priority 4: Under or over calorie target ──
  if (caloriesDiff > 200) {
    return {
      title: '📊 Daily Wrap-up',
      body: `You are ${Math.round(caloriesDiff)} calories under your target today. ${snap.caloriesEaten} / ${snap.targetCalories} kcal eaten.`,
    };
  }

  if (caloriesDiff < -200) {
    return {
      title: '📊 Daily Wrap-up',
      body: `You went ${Math.abs(Math.round(caloriesDiff))} calories over target today. Don't stress — tomorrow is a fresh start! 🌅`,
    };
  }

  // ── Priority 5: On track — celebrate! ──
  return {
    title: '🎉 Great Day!',
    body: `You ate ${snap.caloriesEaten} kcal (target: ${snap.targetCalories}) and drank ${waterLiters}L water. Keep it up! 🔥`,
  };
}

// ── Public API ──────────────────────────────────────────────────────────────

export interface AppReminderSettings {
  mealReminders: boolean;
  dailySummaries: boolean;
}

/**
 * Cancel and reschedule all meal and summary notifications.
 * Call this:
 *  1. When a toggle changes in NotificationsScreen
 *  2. On every app foreground (AppState → 'active') for timezone resilience
 *  3. After the user logs food/water (to refresh the dynamic summary text)
 */
export async function syncAppReminders(settings: AppReminderSettings): Promise<void> {
  try {
    await ensureChannel();

    // ── Cancel all existing meal/summary notifications by their stable IDs ──
    await notifee.cancelNotification(IDS.BREAKFAST);
    await notifee.cancelNotification(IDS.LUNCH);
    await notifee.cancelNotification(IDS.DINNER);
    await notifee.cancelNotification(IDS.SUMMARY);

    Logger.log('[AppNotif] Cleared existing meal & summary notifications.');

    // ── Schedule meal reminders ──
    if (settings.mealReminders) {
      await scheduleDailyNotification(
        IDS.BREAKFAST,
        '🥪 Good Morning!',
        "Start your day right — log your breakfast now.",
        SCHEDULE.BREAKFAST.h,
        SCHEDULE.BREAKFAST.m,
      );
      await scheduleDailyNotification(
        IDS.LUNCH,
        '🥗 Lunchtime!',
        "Don't forget to log your lunch. Stay on track!",
        SCHEDULE.LUNCH.h,
        SCHEDULE.LUNCH.m,
      );
      await scheduleDailyNotification(
        IDS.DINNER,
        '🥩 Dinner Time!',
        "Wind down and log your dinner. You're almost done for the day!",
        SCHEDULE.DINNER.h,
        SCHEDULE.DINNER.m,
      );
      Logger.log('[AppNotif] ✅ Scheduled 3 meal reminders (Breakfast 9:00, Lunch 13:30, Dinner 20:00).');
    }

    // ── Schedule smart daily summary ──
    if (settings.dailySummaries) {
      const snap = await getTodaySnapshot();
      const { title, body } = buildSmartSummary(snap);

      await scheduleDailyNotification(
        IDS.SUMMARY,
        title,
        body,
        SCHEDULE.SUMMARY.h,
        SCHEDULE.SUMMARY.m,
      );
      Logger.log(`[AppNotif] ✅ Scheduled smart daily summary at 21:30. Text: "${body}"`);
    }
  } catch (error) {
    Logger.error('[AppNotif] ❌ syncAppReminders error:', error);
  }
}

/**
 * Convenience: read settings from the Zustand store and sync.
 * Safe to call from non-React contexts (uses getState()).
 */
export async function syncAppRemindersFromStore(): Promise<void> {
  try {
    // Dynamic import to avoid circular deps
    const { useNotificationSettingsStore } = require('../store/useNotificationSettingsStore');
    const state = useNotificationSettingsStore.getState();
    await syncAppReminders({
      mealReminders: state.mealReminders,
      dailySummaries: state.dailySummaries,
    });
  } catch (error) {
    Logger.error('[AppNotif] syncAppRemindersFromStore error:', error);
  }
}
