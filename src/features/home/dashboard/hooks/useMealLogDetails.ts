import { useEffect, useState } from 'react';
import { Q } from '@nozbe/watermelondb';
import { database } from '../../../../database';
import DailyLog from '../../../../database/models/DailyLog';
import FoodLog from '../../../../database/models/FoodLog';
import auth from '@react-native-firebase/auth';

export interface MealLogDetails {
  foods: FoodLog[];
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
}

export const useMealLogDetails = (mealType: string) => {
  const [data, setData] = useState<MealLogDetails>({
    foods: [],
    calories: 0,
    carbs: 0,
    protein: 0,
    fat: 0,
  });

  useEffect(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const dailyLogsCollection = database.get<DailyLog>('daily_logs');
    const foodLogsCollection = database.get<FoodLog>('food_logs');

    let dailyLogSub: any;
    let foodLogSub: any;

    const uid = auth().currentUser?.uid ?? '';

    dailyLogSub = dailyLogsCollection.query(Q.where('user_id', uid), Q.where('date', todayStr)).observe().subscribe((logs) => {
      const currentDailyLog = logs[0];
      
      if (foodLogSub) foodLogSub.unsubscribe();
      
      if (currentDailyLog) {
        foodLogSub = foodLogsCollection
          .query(
            Q.where('daily_log_id', currentDailyLog.id),
            Q.where('meal_type', mealType)
          )
          .observeWithColumns(['calories', 'protein', 'carbs', 'fat', 'grams_eaten', 'name', 'emoji'])
          .subscribe((foods) => {
            let calories = 0, carbs = 0, protein = 0, fat = 0;
            foods.forEach(f => {
              calories += f.calories || 0;
              carbs += f.carbs || 0;
              protein += f.protein || 0;
              fat += f.fat || 0;
            });
            setData({
              foods,
              calories: Math.round(calories),
              carbs: Math.round(carbs),
              protein: Math.round(protein),
              fat: Math.round(fat),
            });
          });
      } else {
        setData({ foods: [], calories: 0, carbs: 0, protein: 0, fat: 0 });
      }
    });

    return () => {
      if (dailyLogSub) dailyLogSub.unsubscribe();
      if (foodLogSub) foodLogSub.unsubscribe();
    };
  }, [mealType]);

  return data;
};
