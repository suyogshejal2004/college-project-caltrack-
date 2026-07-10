import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Q } from '@nozbe/watermelondb';
import { database } from './index';
import { Logger } from '../utils/logger';
import DailyLog from './models/DailyLog';
import FoodLog from './models/FoodLog';

const BATCH_LIMIT = 450;

export const getDeviceId = async () => {
  let deviceId = await AsyncStorage.getItem('@device_id');
  if (!deviceId) {
    deviceId = `dev_${Math.random().toString(36).substring(2, 15)}`;
    await AsyncStorage.setItem('@device_id', deviceId);
  }
  return deviceId;
};

const chunkArray = <T>(arr: T[], size: number): T[][] => {
  return Array.from({ length: Math.ceil(arr.length / size) }, (v, i) =>
    arr.slice(i * size, i * size + size)
  );
};

// ── DIRTY DATE DETECTION ───────────────────────────────────────────────────

const getDirtyDates = async (forceToday = false): Promise<string[]> => {
  const lastSyncStr = await AsyncStorage.getItem('@cloud_sync_last_time');
  const lastSyncTime = lastSyncStr ? parseInt(lastSyncStr, 10) : 0;
  
  const dirtyDates = new Set<string>();

  if (forceToday) {
    dirtyDates.add(new Date().toISOString().split('T')[0]);
  }

  // 1. Find daily logs that were updated
  const updatedDailyLogs = await database.collections
    .get<DailyLog>('daily_logs')
    .query(Q.where('updated_at', Q.gt(lastSyncTime)))
    .fetch();
    
  updatedDailyLogs.forEach(log => dirtyDates.add(log.date));

  // 2. Find food logs that were updated
  const updatedFoodLogs = await database.collections
    .get<FoodLog>('food_logs')
    .query(Q.where('updated_at', Q.gt(lastSyncTime)))
    .fetch();
    
  for (const fLog of updatedFoodLogs) {
    const dLog = await fLog.dailyLog.fetch();
    if (dLog) {
      dirtyDates.add((dLog as DailyLog).date);
    }
  }

  return Array.from(dirtyDates);
};

// ── SNAPSHOT GENERATOR ───────────────────────────────────────────────────────

const generateDailySnapshot = async (date: string) => {
  const dailyLogs = await database.collections
    .get<DailyLog>('daily_logs')
    .query(Q.where('date', date))
    .fetch();

  if (dailyLogs.length === 0) return null;

  const day = dailyLogs[0];
  const foodLogs = await day.foodLogs.fetch();
  // Phase 2 will fetch waterLogs and activityLogs here

  const meals = foodLogs.map((log: any) => ({
    id: log.id,
    meal_type: log.mealType,
    name: log.name,
    calories: log.calories,
    protein: log.protein,
    carbs: log.carbs,
    fat: log.fat,
    grams_eaten: log.gramsEaten,
    food_id: log.foodId,
    emoji: log.emoji,
    created_at: log.createdAt?.getTime() || Date.now(),
    updated_at: log.updatedAt?.getTime() || Date.now(),
  }));

  const deviceId = await getDeviceId();

  const snapshot = {
    date: day.date,
    summary: {
      calories_burned: day.caloriesBurned || 0,
      water_glasses: day.waterGlasses || 0,
      water_ml: day.waterMl || 0,
    },
    meals,
    activities: [], // Placeholder for Phase 2
    water_logs: [], // Placeholder for Phase 2
    updated_at: day.updatedAt?.getTime() || Date.now(),
    device_id: deviceId,
    sync_version: 1,
  };

  Logger.log(`[DAILY SNAPSHOT GENERATED] ${date} with ${meals.length} meals`);
  return snapshot;
};

// ── SYNC ENGINE ──────────────────────────────────────────────────────────────

export const checkCloudBackup = async (): Promise<boolean> => {
  const user = auth().currentUser;
  if (!user) return false;

  try {
    const ref = firestore().collection('users').doc(user.uid).collection('daily_logs');
    const snapshot = await ref.limit(1).get();
    return !snapshot.empty;
  } catch (error) {
    Logger.error('[SYNC ERROR] Failed to check cloud backup:', error);
    return false;
  }
};

export const syncWithFirebase = async (isManual = false) => {
  const user = auth().currentUser;
  if (!user) {
    Logger.error('[SYNC ERROR] User not authenticated. Skipping sync.');
    return;
  }

  try {
    const dirtyDates = await getDirtyDates(isManual);
    if (dirtyDates.length === 0) {
      Logger.log('[SYNC] No dirty dates to sync.');
      return;
    }

    Logger.log(`[SYNC] Pushing ${dirtyDates.length} days to cloud...`);
    const batch = firestore().batch();
    const syncedDates: string[] = [];

    const collectionRef = firestore().collection('users').doc(user.uid).collection('daily_logs');

    for (const date of dirtyDates) {
      const snapshot = await generateDailySnapshot(date);
      if (snapshot) {
        const docRef = collectionRef.doc(date);
        batch.set(docRef, snapshot, { merge: true });
        syncedDates.push(date);
      }
    }

    if (syncedDates.length > 0) {
      await batch.commit();
      
      const now = Date.now();
      await AsyncStorage.setItem('@cloud_sync_last_time', now.toString());
      Logger.log(`[DAY SYNCED] Successfully synced dates: ${syncedDates.join(', ')}`);
    }

  } catch (error) {
    Logger.error('[SYNC FAILED] Exception during Snapshot Push:', error);
    throw error;
  }
};

export const restoreCloudBackup = async () => {
  const user = auth().currentUser;
  if (!user) throw new Error('User not authenticated');

  Logger.log('[RESTORE DAILY SNAPSHOT] Starting explicit Restore (Replace Flow)...');
  
  try {
    const snapshotCollection = await firestore()
      .collection('users')
      .doc(user.uid)
      .collection('daily_logs')
      .get();

    if (snapshotCollection.empty) {
      Logger.log('[RESTORE] No cloud data found.');
      return;
    }

    // 1. Wipe local tables entirely for the "Replace" flow
    await database.write(async () => {
      const dailyLogs = await database.collections.get('daily_logs').query().fetch();
      const foodLogs = await database.collections.get('food_logs').query().fetch();
      
      const ops = [
        ...dailyLogs.map(m => m.prepareDestroyPermanently()),
        ...foodLogs.map(m => m.prepareDestroyPermanently()),
      ];
      
      // Execute local wipe
      const chunks = chunkArray(ops, 400);
      for (const chunk of chunks) {
        await database.batch(...chunk);
      }
    });

    // 2. Rebuild local tables from snapshots
    await database.write(async () => {
      const createOps: any[] = [];
      const dailyLogsCollection = database.collections.get('daily_logs');
      const foodLogsCollection = database.collections.get('food_logs');

      snapshotCollection.docs.forEach((doc) => {
        const data = doc.data();
        
        // Create Daily Log
        const newDailyLog = dailyLogsCollection.prepareCreate((log: any) => {
          log.id = doc.id; // Usually we use standard WDB IDs, but for daily logs date-based IDs or random IDs is fine.
          // Wait, daily logs are fetched by `date` query, so standard WDB IDs are fine if we set date.
          // Let's let WDB generate the ID.
          log.date = data.date;
          log.userId = user.uid;
          log.caloriesBurned = data.summary?.calories_burned || 0;
          log.waterGlasses = data.summary?.water_glasses || 0;
          log.waterMl = data.summary?.water_ml || 0;
        });
        
        createOps.push(newDailyLog);

        // Create nested Food Logs
        if (data.meals && Array.isArray(data.meals)) {
          data.meals.forEach((meal: any) => {
            const newFoodLog = foodLogsCollection.prepareCreate((fLog: any) => {
              fLog.id = meal.id; // Preserve stable ID to avoid duplicates
              fLog.userId = user.uid;
              fLog.dailyLog.id = newDailyLog.id;
              fLog.mealType = meal.meal_type;
              fLog.name = meal.name;
              fLog.calories = meal.calories;
              fLog.protein = meal.protein;
              fLog.carbs = meal.carbs;
              fLog.fat = meal.fat;
              fLog.gramsEaten = meal.grams_eaten;
              fLog.foodId = meal.food_id;
              fLog.emoji = meal.emoji;
            });
            createOps.push(newFoodLog);
          });
        }
      });

      const chunks = chunkArray(createOps, 400);
      for (const chunk of chunks) {
        await database.batch(...chunk);
      }
    });

    Logger.log('[RESTORE DAILY SNAPSHOT] Successfully rebuilt WatermelonDB from cloud snapshots.');

  } catch (error) {
    Logger.error('[RESTORE FAILED] Exception during Snapshot Restore:', error);
    throw error;
  }
};
