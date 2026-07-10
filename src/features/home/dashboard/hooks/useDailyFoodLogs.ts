import { useEffect, useState } from 'react';
import { Q } from '@nozbe/watermelondb';
import { database } from '../../../../database';
import DailyLog from '../../../../database/models/DailyLog';
import FoodLog from '../../../../database/models/FoodLog';
import User from '../../../../database/models/User';
import auth from '@react-native-firebase/auth';

export interface DailyFoodLogDetails {
  foods: FoodLog[];
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  targets: {
    calories: number;
    carbs: number;
    protein: number;
    fat: number;
  };
}

export const useDailyFoodLogs = (dateStr: string) => {
  const [data, setData] = useState<DailyFoodLogDetails>({
    foods: [],
    calories: 0,
    carbs: 0,
    protein: 0,
    fat: 0,
    targets: { calories: 2000, carbs: 250, protein: 150, fat: 65 },
  });

  useEffect(() => {
    const usersCollection = database.get<User>('users');
    const dailyLogsCollection = database.get<DailyLog>('daily_logs');
    const foodLogsCollection = database.get<FoodLog>('food_logs');

    let userSub: any;
    let dailyLogSub: any;
    let foodLogSub: any;

    let currentUser: User | undefined;
    let currentFoods: FoodLog[] = [];

    const updateState = () => {
      let targetCalories = currentUser?.dailyCalories || 2000;
      let targetCarbs = currentUser?.dailyCarbs || 250;
      let targetProtein = currentUser?.dailyProtein || 150;
      let targetFat = currentUser?.dailyFat || 65;

      let calories = 0, carbs = 0, protein = 0, fat = 0;
      currentFoods.forEach(f => {
        calories += f.calories || 0;
        carbs += f.carbs || 0;
        protein += f.protein || 0;
        fat += f.fat || 0;
      });

      setData({
        foods: currentFoods,
        calories: Math.round(calories),
        carbs: Math.round(carbs),
        protein: Math.round(protein),
        fat: Math.round(fat),
        targets: {
          calories: targetCalories,
          carbs: targetCarbs,
          protein: targetProtein,
          fat: targetFat,
        },
      });
    };

    const uid = auth().currentUser?.uid ?? '';

    userSub = usersCollection
      .query(Q.where('firebase_uid', uid))
      .observeWithColumns(['daily_calories', 'daily_protein', 'daily_carbs', 'daily_fat'])
      .subscribe((users) => {
        currentUser = users[0];
        updateState();
      });

    dailyLogSub = dailyLogsCollection
      .query(Q.where('user_id', uid), Q.where('date', dateStr))
      .observe()
      .subscribe((logs) => {
      const currentDailyLog = logs[0];
      
      if (foodLogSub) foodLogSub.unsubscribe();
      
      if (currentDailyLog) {
        foodLogSub = foodLogsCollection
          .query(Q.where('daily_log_id', currentDailyLog.id))
          .observeWithColumns(['calories', 'protein', 'carbs', 'fat', 'grams_eaten', 'name', 'emoji'])
          .subscribe((foods) => {
            currentFoods = foods;
            updateState();
          });
      } else {
        currentFoods = [];
        updateState();
      }
    });

    return () => {
      if (userSub) userSub.unsubscribe();
      if (dailyLogSub) dailyLogSub.unsubscribe();
      if (foodLogSub) foodLogSub.unsubscribe();
    };
  }, [dateStr]);

  return data;
};
