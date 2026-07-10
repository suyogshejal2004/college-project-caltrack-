import { useEffect, useState, useCallback } from 'react';
import { database } from '../../../../database';
import { Q } from '@nozbe/watermelondb';
import DailyLog from '../../../../database/models/DailyLog';
import FoodLog from '../../../../database/models/FoodLog';
import ActivityLog from '../../../../database/models/ActivityLog';
import User from '../../../../database/models/User';
import auth from '@react-native-firebase/auth';

export type RangePeriod = 'weekly' | 'monthly' | 'yearly';

export interface DayData {
  date: string;        // 'YYYY-MM-DD'
  label: string;       // '16', 'Mon', 'Jan'
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  burned: number;
  water: number;   // glasses (legacy)
  waterMl: number; // actual mL
}

export interface InsightsData {
  days: DayData[];
  avgCalories: number;
  avgBurned: number;
  totalCalories: number;
  totalBurned: number;
  targetCalories: number;
  targetWaterMl: number;
  bestDay: DayData | null;
  daysLogged: number;
}

function buildDateRange(period: RangePeriod, offset: number): { start: Date; end: Date } {
  const now = new Date();

  if (period === 'weekly') {
    const dayOfWeek = now.getDay(); // 0=Sun
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - dayOfWeek - offset * 7);
    weekStart.setHours(0, 0, 0, 0);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    return { start: weekStart, end: weekEnd };
  }

  if (period === 'monthly') {
    const monthStart = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() - offset + 1, 0, 23, 59, 59, 999);
    return { start: monthStart, end: monthEnd };
  }

  // yearly
  const year = now.getFullYear() - offset;
  return {
    start: new Date(year, 0, 1),
    end: new Date(year, 11, 31, 23, 59, 59, 999),
  };
}

function toDateStr(d: Date): string {
  return d.toISOString().split('T')[0];
}

function buildDayLabels(period: RangePeriod, start: Date, end: Date): string[] {
  if (period === 'weekly') return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  if (period === 'monthly') {
    const days: string[] = [];
    const cur = new Date(start);
    while (cur <= end) {
      days.push(cur.getDate().toString());
      cur.setDate(cur.getDate() + 1);
    }
    return days;
  }
  return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
}

export const useInsightsData = (period: RangePeriod, offset: number) => {
  const [data, setData] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { start, end } = buildDateRange(period, offset);
      const startStr = toDateStr(start);
      const endStr = toDateStr(end);

      // Fetch user for target calories — scoped by Firebase UID
      const uid = auth().currentUser?.uid ?? '';
      const users = await database.collections.get<User>('users')
        .query(Q.where('firebase_uid', uid))
        .fetch();
      const targetCalories = users[0]?.dailyCalories || 2000;
      const targetWaterMl = users[0]?.waterGoalMl || 2500;

      // Fetch all daily logs in range — scoped to current user
      const dailyLogs = await database.collections
        .get<DailyLog>('daily_logs')
        .query(
          Q.where('user_id', uid),
          Q.where('date', Q.gte(startStr)),
          Q.where('date', Q.lte(endStr)),
        )
        .fetch();

      const dailyLogMap = new Map(dailyLogs.map((d) => [d.date, d]));

      // Fetch all food logs for those daily log IDs
      const dailyLogIds = dailyLogs.map((d) => d.id);

      let allFoodLogs: FoodLog[] = [];
      let allActivityLogs: ActivityLog[] = [];

      if (dailyLogIds.length > 0) {
        allFoodLogs = await database.collections
          .get<FoodLog>('food_logs')
          .query(Q.where('daily_log_id', Q.oneOf(dailyLogIds)))
          .fetch();

        allActivityLogs = await database.collections
          .get<ActivityLog>('activity_logs')
          .query(Q.where('daily_log_id', Q.oneOf(dailyLogIds)))
          .fetch();
      }

      // Group food logs by daily_log_id
      const foodByLog = new Map<string, FoodLog[]>();
      allFoodLogs.forEach((fl) => {
        const arr = foodByLog.get(fl.dailyLogId) || [];
        arr.push(fl);
        foodByLog.set(fl.dailyLogId, arr);
      });

      const actByLog = new Map<string, ActivityLog[]>();
      allActivityLogs.forEach((al) => {
        const arr = actByLog.get(al.dailyLogId) || [];
        arr.push(al);
        actByLog.set(al.dailyLogId, arr);
      });

      // Build day slots
      const days: DayData[] = [];
      const labels = buildDayLabels(period, start, end);

      if (period === 'weekly') {
        for (let i = 0; i < 7; i++) {
          const d = new Date(start);
          d.setDate(start.getDate() + i);
          const dateStr = toDateStr(d);
          const log = dailyLogMap.get(dateStr);
          const foodLogs = log ? foodByLog.get(log.id) || [] : [];
          const actLogs = log ? actByLog.get(log.id) || [] : [];
          days.push({
            date: dateStr,
            label: labels[i],
            calories: foodLogs.reduce((s, f) => s + (f.calories || 0), 0),
            carbs: foodLogs.reduce((s, f) => s + (f.carbs || 0), 0),
            protein: foodLogs.reduce((s, f) => s + (f.protein || 0), 0),
            fat: foodLogs.reduce((s, f) => s + (f.fat || 0), 0),
            burned: actLogs.reduce((s, a) => s + (a.caloriesBurned || 0), 0),
            water: log?.waterGlasses || 0,
            waterMl: log?.waterMl || 0,
          });
        }
      } else if (period === 'monthly') {
        const cur = new Date(start);
        let li = 0;
        while (cur <= end) {
          const dateStr = toDateStr(cur);
          const log = dailyLogMap.get(dateStr);
          const foodLogs = log ? foodByLog.get(log.id) || [] : [];
          const actLogs = log ? actByLog.get(log.id) || [] : [];
          days.push({
            date: dateStr,
            label: labels[li],
            calories: foodLogs.reduce((s, f) => s + (f.calories || 0), 0),
            carbs: foodLogs.reduce((s, f) => s + (f.carbs || 0), 0),
            protein: foodLogs.reduce((s, f) => s + (f.protein || 0), 0),
            fat: foodLogs.reduce((s, f) => s + (f.fat || 0), 0),
            burned: actLogs.reduce((s, a) => s + (a.caloriesBurned || 0), 0),
            water: log?.waterGlasses || 0,
            waterMl: log?.waterMl || 0,
          });
          cur.setDate(cur.getDate() + 1);
          li++;
        }
      } else {
        // yearly — group by month
        for (let m = 0; m < 12; m++) {
          const monthDailies = dailyLogs.filter((dl) => {
            const dlDate = new Date(dl.date);
            return dlDate.getMonth() === m;
          });
          const foodLogs = monthDailies.flatMap((dl) => foodByLog.get(dl.id) || []);
          const actLogs = monthDailies.flatMap((dl) => actByLog.get(dl.id) || []);
          const monthStr = `${start.getFullYear()}-${String(m + 1).padStart(2, '0')}-01`;
          days.push({
            date: monthStr,
            label: labels[m],
            calories: foodLogs.reduce((s, f) => s + (f.calories || 0), 0),
            carbs: foodLogs.reduce((s, f) => s + (f.carbs || 0), 0),
            protein: foodLogs.reduce((s, f) => s + (f.protein || 0), 0),
            fat: foodLogs.reduce((s, f) => s + (f.fat || 0), 0),
            burned: actLogs.reduce((s, a) => s + (a.caloriesBurned || 0), 0),
            water: monthDailies.reduce((s, dl) => s + (dl.waterGlasses || 0), 0),
            waterMl: monthDailies.reduce((s, dl) => s + (dl.waterMl || 0), 0),
          });
        }
      }

      const logged = days.filter((d) => d.calories > 0);
      const totalCalories = days.reduce((s, d) => s + d.calories, 0);
      const totalBurned = days.reduce((s, d) => s + d.burned, 0);
      const avgCalories = logged.length > 0 ? Math.round(totalCalories / logged.length) : 0;
      const avgBurned = logged.length > 0 ? Math.round(totalBurned / logged.length) : 0;
      const bestDay = logged.length > 0 ? logged.reduce((best, d) => d.calories > best.calories ? d : best, logged[0]) : null;

      setData({
        days,
        avgCalories,
        avgBurned,
        totalCalories,
        totalBurned,
        targetCalories,
        targetWaterMl,
        bestDay,
        daysLogged: logged.length,
      });
    } catch (e) {
      console.error('useInsightsData error', e);
    } finally {
      setLoading(false);
    }
  }, [period, offset]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, refetch: fetchData };
};
