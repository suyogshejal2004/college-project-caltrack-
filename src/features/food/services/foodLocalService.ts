import { Q } from '@nozbe/watermelondb';
import { database } from '../../../database';
import Food from '../../../database/models/Food';
import DailyLog from '../../../database/models/DailyLog';
import FoodLog from '../../../database/models/FoodLog';
import User from '../../../database/models/User';
import { FoodItem } from '../store/foodStore';
import { Logger } from '../../../utils/logger';
import auth from '@react-native-firebase/auth';

export const foodLocalService = {
  searchLocalFoods: async (
    query: string,
    limit = 15,
    page = 0,
  ): Promise<FoodItem[]> => {
    if (!query) return [];

    try {
      const foodsCollection = database.collections.get<Food>('foods');
      const lowerQuery = query.toLowerCase();
      const safeQuery = Q.sanitizeLikeString(lowerQuery);
      const results = await foodsCollection
        .query(
          // 🚨 Wrap the conditions in Q.or()
          Q.or(
            Q.where('name', Q.like(`%${safeQuery}%`)),
            // Note: Use the exact column name from your schema ('search_terms')
            Q.where('search_terms', Q.like(`%${safeQuery}%`)),
          ),
          Q.take(limit),
          Q.skip(page * limit),
        )
        .fetch();

      return results.map(foodLocalService.mapDbToFoodItem);
    } catch (error) {
      Logger.error('Error searching local foods', error);
      return [];
    }
  },

  saveFoodToLocalDB: async (formattedFood: FoodItem) => {
    try {
      const foodsCollection = database.collections.get<Food>('foods');

      await database.write(async () => {
        const existing = await foodsCollection
          .query(Q.where('remote_id', formattedFood.id))
          .fetch();

        if (existing.length > 0) return;

        await foodsCollection.create((dbFood: any) => {
          dbFood.remoteId = formattedFood.id;
          dbFood.name = formattedFood.name;
          dbFood.category = formattedFood.category;
          dbFood.emoji = formattedFood.emoji;

          dbFood.baseUnit = formattedFood.base.unit;
          dbFood.baseQty = formattedFood.base.qty;

          dbFood.calories = formattedFood.nutrition.calories;
          dbFood.protein = formattedFood.nutrition.protein;
          dbFood.carbs = formattedFood.nutrition.carbs;
          dbFood.fat = formattedFood.nutrition.fat;

          dbFood.servingName = formattedFood.default_serving.name;
          dbFood.servingGrams = formattedFood.default_serving.grams;

          dbFood.searchTerms = JSON.stringify(formattedFood.searchTerms || []);
          dbFood.tags = JSON.stringify(formattedFood.tags || ['api_imported']);
          dbFood.regions = JSON.stringify(formattedFood.regions || []);
          dbFood.isVerified = formattedFood.is_verified || false;
        });
      });
    } catch (error) {
      Logger.error('Error saving food to local DB', error);
    }
  },

  updateFoodInLocalDB: async (formattedFood: FoodItem) => {
    try {
      const foodsCollection = database.collections.get<Food>('foods');
      await database.write(async () => {
        const existing = await foodsCollection
          .query(Q.where('remote_id', formattedFood.id))
          .fetch();

        if (existing.length > 0) {
          const foodToUpdate = existing[0];
          await foodToUpdate.update((dbFood: any) => {
            dbFood.name = formattedFood.name;
            dbFood.category = formattedFood.category;
            dbFood.emoji = formattedFood.emoji;
            dbFood.baseUnit = formattedFood.base.unit;
            dbFood.baseQty = formattedFood.base.qty;
            dbFood.calories = formattedFood.nutrition.calories;
            dbFood.protein = formattedFood.nutrition.protein;
            dbFood.carbs = formattedFood.nutrition.carbs;
            dbFood.fat = formattedFood.nutrition.fat;
            dbFood.servingName = formattedFood.default_serving.name;
            dbFood.servingGrams = formattedFood.default_serving.grams;
            dbFood.searchTerms = JSON.stringify(
              formattedFood.searchTerms || [],
            );
            dbFood.tags = JSON.stringify(formattedFood.tags || ['custom_food']);
          });
        }
      });
    } catch (error) {
      Logger.error('Error updating food in local DB', error);
    }
  },

  mapDbToFoodItem: (dbFood: Food): FoodItem => {
    let regions = [];
    let tags = [];
    let searchTerms = [];

    try { regions = dbFood.regions ? JSON.parse(dbFood.regions) : []; } catch (e) {}
    try { tags = dbFood.tags ? JSON.parse(dbFood.tags) : []; } catch (e) {}
    try { searchTerms = dbFood.searchTerms ? JSON.parse(dbFood.searchTerms) : []; } catch (e) {}

    return {
      id: dbFood.remoteId,
      name: dbFood.name,
      category: dbFood.category,
      emoji: dbFood.emoji,
      base: {
        unit: dbFood.baseUnit,
        qty: dbFood.baseQty,
      },
      nutrition: {
        calories: dbFood.calories,
        protein: dbFood.protein,
        carbs: dbFood.carbs,
        fat: dbFood.fat,
      },
      micros: {
        cholesterol: dbFood.cholesterol,
        sodium: dbFood.sodium,
        calcium: dbFood.calcium,
        iron: dbFood.iron,
        potassium: dbFood.potassium,
      },
      default_serving: {
        name: dbFood.servingName,
        grams: dbFood.servingGrams,
      },
      regions,
      tags,
      searchTerms,
      is_verified: dbFood.isVerified,
    };
  },

  logSingleFoodToDailyLog: async (
    food: FoodItem,
    mealName: string,
    selectedDateStr: string,
    quantity: number = 1,
    unit: string = 'serving'
  ) => {
    try {
      const uid = auth().currentUser?.uid;
      if (!uid) throw new Error('Not authenticated');

      await database.write(async () => {
        const dailyLogsCollection = database.get<DailyLog>('daily_logs');
        // Scope by user_id so User 2 never picks up User 1's daily log
        const existingLogs = await dailyLogsCollection
          .query(Q.where('user_id', uid), Q.where('date', selectedDateStr))
          .fetch();
        let dailyLog = existingLogs[0];

        if (!dailyLog) {
          dailyLog = await dailyLogsCollection.create((log) => {
            log.userId = uid;  // Firebase UID
            log.date = selectedDateStr;
            log.caloriesBurned = 0;
            log.waterGlasses = 0;
          });
        }

        const foodLogsCollection = database.get<FoodLog>('food_logs');
        
        const totalGrams = unit === 'serving'
          ? quantity * food.default_serving.grams
          : quantity;
        const mul = totalGrams / food.base.qty;
        
        await foodLogsCollection.create((log: any) => {
          log.userId = uid;       // v17 direct scope
          log.dailyLogId = dailyLog.id;
          log.mealType = mealName || 'Snacks';
          log.foodId = food.id;
          log.name = food.name;
          log.emoji = food.emoji;
          log.gramsEaten = totalGrams;
          log.calories = Math.round(food.nutrition.calories * mul);
          log.protein = Math.round(food.nutrition.protein * mul);
          log.carbs = Math.round(food.nutrition.carbs * mul);
          log.fat = Math.round(food.nutrition.fat * mul);
        });
      });
      return true;
    } catch (e) {
      Logger.error('Failed to log food directly', e);
      return false;
    }
  },

  updateDailyFoodLog: async (
    logId: string,
    food: FoodItem,
    quantity: number,
    unit: string
  ) => {
    try {
      const foodLogsCollection = database.collections.get<FoodLog>('food_logs');
      await database.write(async () => {
        const log = await foodLogsCollection.find(logId);
        if (log) {
          const totalGrams = unit === 'serving'
            ? quantity * food.default_serving.grams
            : quantity;
          const mul = totalGrams / food.base.qty;

          await log.update((record: any) => {
            record.gramsEaten = totalGrams;
            record.calories = Math.round(food.nutrition.calories * mul);
            record.protein = Math.round(food.nutrition.protein * mul);
            record.carbs = Math.round(food.nutrition.carbs * mul);
            record.fat = Math.round(food.nutrition.fat * mul);
          });
        }
      });
      return true;
    } catch (e) {
      Logger.error('Failed to update food log', e);
      return false;
    }
  },
};
