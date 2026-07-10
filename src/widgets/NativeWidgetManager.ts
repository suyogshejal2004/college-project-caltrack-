import { NativeModules, Platform } from 'react-native';
import { database } from '../database';
import { Q } from '@nozbe/watermelondb';
import auth from '@react-native-firebase/auth';
import { getLocalDateString } from '../utils/dateUtils';
import User from '../database/models/User';
import DailyLog from '../database/models/DailyLog';
import FoodLog from '../database/models/FoodLog';

const { WidgetCommunicationModule } = NativeModules;

export interface WidgetDataPayload {
  targetCalories: number;
  caloriesEaten: number;
  waterGlasses: number;
  waterTarget: number;
  steps: number;
  stepsTarget: number;
  streak: number;
}

export const syncWidgets = async () => {
  if (Platform.OS !== 'android' || !WidgetCommunicationModule) return;

  try {
    const uid = auth().currentUser?.uid || '';
    if (!uid) return;

    const todayStr = getLocalDateString(new Date());

    // Fetch User Target Calories
    const usersCollection = database.collections.get<User>('users');
    const userList = await usersCollection.query(Q.where('firebase_uid', uid)).fetch();
    const targetCalories = userList.length > 0 ? userList[0].dailyCalories : 2000;

    // Fetch Daily Log
    const dailyLogsCollection = database.collections.get<DailyLog>('daily_logs');
    const logs = await dailyLogsCollection.query(
      Q.where('user_id', uid),
      Q.where('date', todayStr)
    ).fetch();

    let caloriesEaten = 0;
    let waterConsumed = 0;
    let steps = 0;
    let stepsTarget = 10000;

    if (logs.length > 0) {
      const dailyLog = logs[0];
      waterConsumed = dailyLog.waterGlasses || 0;

      // Fetch Food Logs
      const foodLogsCollection = database.collections.get<FoodLog>('food_logs');
      const foodLogs = await foodLogsCollection.query(Q.where('daily_log_id', dailyLog.id)).fetch();
      caloriesEaten = foodLogs.reduce((sum, log) => sum + (log.calories || 0), 0);
    }

    const payload: WidgetDataPayload = {
      targetCalories,
      caloriesEaten,
      waterGlasses: waterConsumed,
      waterTarget: 8,
      steps,
      stepsTarget,
      streak: 0,
    };

    console.log('[NativeWidgetManager] Syncing to Android:', payload);
    WidgetCommunicationModule.syncWidgetData(JSON.stringify(payload));
  } catch (error) {
    console.error('[NativeWidgetManager] Failed to sync widget data:', error);
  }
};
