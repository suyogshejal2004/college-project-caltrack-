import { Model } from '@nozbe/watermelondb';
import {
  field,
  date,
  readonly,
  relation,
} from '@nozbe/watermelondb/decorators';

export default class FoodLog extends Model {
  static table = 'food_logs';

  // 🚨 Connects back to the DailyLog
  @field('daily_log_id') dailyLogId!: string;

  // Added v17: direct user scope for efficient user-only queries
  @field('user_id') userId!: string;

  @field('meal_type') mealType!: string; // 'Breakfast', 'Lunch', etc.
  @field('food_id') foodId!: string; // References the Food table ID

  // We save a snapshot of the name/emoji so we don't have to constantly join tables just to display the list
  @field('name') name!: string;
  @field('emoji') emoji!: string;

  // The actual amount they ate
  @field('grams_eaten') gramsEaten!: number;

  // The calculated macros for that specific portion
  @field('calories') calories!: number;
  @field('protein') protein!: number;
  @field('carbs') carbs!: number;
  @field('fat') fat!: number;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;

  @date('deleted_at') deletedAt?: Date;
  @date('last_synced_at') lastSyncedAt?: Date;
  @field('device_id') deviceId?: string;

  // 🚨 Defines the relationship back to the parent daily log
  @relation('daily_logs', 'daily_log_id') dailyLog!: any;
}
