import { useEffect, useState, useCallback, useRef } from 'react';
import { database } from '../../../../database';
import { Q } from '@nozbe/watermelondb';
import DailyLog from '../../../../database/models/DailyLog';
import FoodLog from '../../../../database/models/FoodLog';
import ActivityLog from '../../../../database/models/ActivityLog';
import User from '../../../../database/models/User';
import { getLocalDateString } from '../../../../utils/dateUtils';
import auth from '@react-native-firebase/auth';

export interface MacroData {
  eaten: number;
  total: number;
  color: string;
}

export interface MealData {
  id: string;
  nameKey: string;
  name: string;
  desc: string;
  eaten: number;
  total: number;
  emoji: string;
}

export interface DashboardData {
  targetCalories: number;
  caloriesEaten: number;
  caloriesBurned: number;
  streak: number;
  longestStreak: number;
  last7Days: { date: string; logged: boolean }[];
  macros: {
    carbs: MacroData;
    protein: MacroData;
    fat: MacroData;
  };
  meals: MealData[];
}

const DEFAULT_DATA: DashboardData = {
  targetCalories: 2000,
  caloriesEaten: 0,
  caloriesBurned: 0,
  streak: 0,
  longestStreak: 0,
  last7Days: [],
  macros: {
    carbs: { eaten: 0, total: 250, color: '#3b82f6' },
    protein: { eaten: 0, total: 150, color: '#eab308' },
    fat: { eaten: 0, total: 65, color: '#ef4444' },
  },
  meals: [
    { id: '1', nameKey: 'breakfast', name: 'Breakfast', desc: 'Log your meal', eaten: 0, total: 500, emoji: '🥪' },
    { id: '2', nameKey: 'lunch', name: 'Lunch', desc: 'Log your meal', eaten: 0, total: 600, emoji: '🥗' },
    { id: '3', nameKey: 'dinner', name: 'Dinner', desc: 'Log your meal', eaten: 0, total: 600, emoji: '🥩' },
    { id: '4', nameKey: 'snacks', name: 'Snacks', desc: 'Log your meal', eaten: 0, total: 300, emoji: '🍎' },
  ],
};

export const useDashboardData = (selectedDateStr?: string) => {
  const [data, setData] = useState<DashboardData>(DEFAULT_DATA);
  // Track subscriptions in a ref so they can be cleaned up without re-triggering effects
  const subsRef = useRef<{ user?: any; dailyLog?: any; food?: any; activity?: any }>({});

  const queryDateStr = selectedDateStr || getLocalDateString();

  useEffect(() => {
    const usersCollection = database.get<User>('users');
    const dailyLogsCollection = database.get<DailyLog>('daily_logs');
    const foodLogsCollection = database.get<FoodLog>('food_logs');
    const activityLogsCollection = database.get<ActivityLog>('activity_logs');

    // Shared mutable state - avoids closure-stale-data issues
    let snapshot = {
      user: null as User | null,
      dailyLog: null as DailyLog | null,
      foodLogs: [] as FoodLog[],
      activityLogs: [] as ActivityLog[],
      allLoggedDates: new Set<string>(),
    };

    let isCancelled = false;

    const computeAndSetData = () => {
      if (isCancelled) return;

      const user = snapshot.user;
      const targetCalories = user?.dailyCalories || 2000;
      const targetProtein = user?.dailyProtein || 150;
      const targetCarbs = user?.dailyCarbs || 250;
      const targetFat = user?.dailyFat || 65;

      let caloriesBurned = 0;
      snapshot.activityLogs.forEach(log => { caloriesBurned += log.caloriesBurned || 0; });

      let caloriesEaten = 0, proteinEaten = 0, carbsEaten = 0, fatEaten = 0;
      const mealTotals: Record<string, number> = { Breakfast: 0, Lunch: 0, Dinner: 0, Snacks: 0 };

      snapshot.foodLogs.forEach(log => {
        caloriesEaten += log.calories || 0;
        proteinEaten += log.protein || 0;
        carbsEaten += log.carbs || 0;
        fatEaten += log.fat || 0;
        if (mealTotals[log.mealType] !== undefined) {
          mealTotals[log.mealType] += log.calories || 0;
        }
      });

      const updatedMeals: MealData[] = [
        { id: '1', nameKey: 'breakfast', name: 'Breakfast', desc: mealTotals.Breakfast > 0 ? `${mealTotals.Breakfast} kcal logged` : 'Log your meal', eaten: mealTotals.Breakfast, total: Math.round(targetCalories * 0.25), emoji: '🥪' },
        { id: '2', nameKey: 'lunch', name: 'Lunch', desc: mealTotals.Lunch > 0 ? `${mealTotals.Lunch} kcal logged` : 'Log your meal', eaten: mealTotals.Lunch, total: Math.round(targetCalories * 0.35), emoji: '🥗' },
        { id: '3', nameKey: 'dinner', name: 'Dinner', desc: mealTotals.Dinner > 0 ? `${mealTotals.Dinner} kcal logged` : 'Log your meal', eaten: mealTotals.Dinner, total: Math.round(targetCalories * 0.25), emoji: '🥩' },
        { id: '4', nameKey: 'snacks', name: 'Snacks', desc: mealTotals.Snacks > 0 ? `${mealTotals.Snacks} kcal logged` : 'Log your meal', eaten: mealTotals.Snacks, total: Math.round(targetCalories * 0.15), emoji: '🍎' },
      ];

      // Calculate Streak
      let currentStreak = 0;
      let longestStreak = 0;
      let tempStreak = 0;
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // Sort dates descending to calculate
      const sortedDates = Array.from(snapshot.allLoggedDates).sort((a, b) => b.localeCompare(a));
      
      // Calculate longest streak historically
      if (sortedDates.length > 0) {
        let prevDateObj = new Date(sortedDates[0]);
        tempStreak = 1;
        longestStreak = 1;
        
        for (let i = 1; i < sortedDates.length; i++) {
          const currDateObj = new Date(sortedDates[i]);
          const diffTime = prevDateObj.getTime() - currDateObj.getTime();
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          
          if (diffDays === 1) {
            tempStreak++;
            longestStreak = Math.max(longestStreak, tempStreak);
          } else {
            tempStreak = 1;
          }
          prevDateObj = currDateObj;
        }
      }

      // Calculate current streak
      const todayStr = getLocalDateString();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = getLocalDateString(yesterday);
      
      let checkDateObj = new Date(today);
      let checkDateStr = todayStr;
      
      if (snapshot.allLoggedDates.has(todayStr)) {
        // Logged today, count backwards
        currentStreak = 1;
        checkDateObj.setDate(checkDateObj.getDate() - 1);
        checkDateStr = getLocalDateString(checkDateObj);
        while (snapshot.allLoggedDates.has(checkDateStr)) {
          currentStreak++;
          checkDateObj.setDate(checkDateObj.getDate() - 1);
          checkDateStr = getLocalDateString(checkDateObj);
        }
      } else if (snapshot.allLoggedDates.has(yesterdayStr)) {
        // Didn't log today yet, but logged yesterday. Streak is still alive
        currentStreak = 1;
        checkDateObj = new Date(yesterday);
        checkDateObj.setDate(checkDateObj.getDate() - 1);
        checkDateStr = getLocalDateString(checkDateObj);
        while (snapshot.allLoggedDates.has(checkDateStr)) {
          currentStreak++;
          checkDateObj.setDate(checkDateObj.getDate() - 1);
          checkDateStr = getLocalDateString(checkDateObj);
        }
      }

      // Update longest streak if current is larger
      longestStreak = Math.max(longestStreak, currentStreak);

      // Prepare last 7 days for UI
      const last7Days = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const dStr = getLocalDateString(d);
        last7Days.push({ date: dStr, logged: snapshot.allLoggedDates.has(dStr) });
      }

      setData({
        targetCalories,
        caloriesEaten,
        caloriesBurned,
        streak: currentStreak,
        longestStreak,
        last7Days,
        macros: {
          carbs: { eaten: carbsEaten, total: targetCarbs, color: '#3b82f6' },
          protein: { eaten: proteinEaten, total: targetProtein, color: '#eab308' },
          fat: { eaten: fatEaten, total: targetFat, color: '#ef4444' },
        },
        meals: updatedMeals,
      });

      // Update Native Widgets whenever data changes
      import('../../../../widgets/NativeWidgetManager').then(m => m.syncWidgets());
    };

    // ─── 1. User subscription — scoped to current Firebase UID ──────────────
    subsRef.current.user = usersCollection
      .query(Q.where('firebase_uid', auth().currentUser?.uid ?? ''))
      .observeWithColumns(['daily_calories', 'daily_protein', 'daily_carbs', 'daily_fat', 'first_name', 'profile_picture'])
      .subscribe(users => {
        snapshot.user = users[0] || null;
        computeAndSetData();
      });

    // ─── 2. All DailyLogs for streak & the selected date — scoped to current user
    const uid = auth().currentUser?.uid ?? '';
    subsRef.current.dailyLog = dailyLogsCollection
      .query(Q.where('user_id', uid))
      .observe()
      .subscribe(allLogs => {
        // Track all dates for streak
        snapshot.allLoggedDates = new Set(allLogs.map(l => l.date));
        
        // Find the log for the currently selected date
        snapshot.dailyLog = allLogs.find(l => l.date === queryDateStr) || null;
        snapshot.foodLogs = [];
        snapshot.activityLogs = [];

        // Unsubscribe old child subscriptions
        if (subsRef.current.food) { subsRef.current.food.unsubscribe(); subsRef.current.food = null; }
        if (subsRef.current.activity) { subsRef.current.activity.unsubscribe(); subsRef.current.activity = null; }

        if (!snapshot.dailyLog) {
          // No log for this date → show zeroed data immediately
          computeAndSetData();
          return;
        }

        const logId = snapshot.dailyLog.id;
        let foodReady = false;
        let activityReady = false;

        // ─── 3a. Food logs for this daily log ─────────────────────────────
        subsRef.current.food = foodLogsCollection
          .query(Q.where('daily_log_id', logId))
          .observeWithColumns(['calories', 'protein', 'carbs', 'fat', 'grams_eaten', 'name', 'emoji'])
          .subscribe(foods => {
            snapshot.foodLogs = foods;
            foodReady = true;
            if (activityReady) computeAndSetData();
            else if (!subsRef.current.activity) computeAndSetData(); // edge case: activity sub not set yet
          });

        // ─── 3b. Activity logs for this daily log ─────────────────────────
        subsRef.current.activity = activityLogsCollection
          .query(Q.where('daily_log_id', logId))
          .observeWithColumns(['calories_burned', 'duration', 'name'])
          .subscribe(activities => {
            snapshot.activityLogs = activities;
            activityReady = true;
            if (foodReady) computeAndSetData();
          });
      });

    return () => {
      isCancelled = true;
      if (subsRef.current.user) { subsRef.current.user.unsubscribe(); subsRef.current.user = null; }
      if (subsRef.current.dailyLog) { subsRef.current.dailyLog.unsubscribe(); subsRef.current.dailyLog = null; }
      if (subsRef.current.food) { subsRef.current.food.unsubscribe(); subsRef.current.food = null; }
      if (subsRef.current.activity) { subsRef.current.activity.unsubscribe(); subsRef.current.activity = null; }
    };
  }, [queryDateStr]);

  return data;
};
