import { Model } from '@nozbe/watermelondb';
import {
  field,
  date,
  readonly,
  children,
} from '@nozbe/watermelondb/decorators';

export default class DailyLog extends Model {
  static table = 'daily_logs';

  static associations = {
    food_logs: { type: 'has_many', foreignKey: 'daily_log_id' },
    water_logs: { type: 'has_many', foreignKey: 'daily_log_id' },
    activity_logs: { type: 'has_many', foreignKey: 'daily_log_id' },
  } as const;

  // 🚨 Connects back to the User model
  @field('user_id') userId!: string;

  @field('date') date!: string; // Format: 'YYYY-MM-DD'
  @field('calories_burned') caloriesBurned!: number;
  @field('water_glasses') waterGlasses!: number;
  @field('water_ml') waterMl!: number;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;

  @date('deleted_at') deletedAt?: Date;
  @date('last_synced_at') lastSyncedAt?: Date;
  @field('device_id') deviceId?: string;
  
  // 🚨 This pulls all food logs that belong to this day
  @children('food_logs') foodLogs!: any;
  
  @children('water_logs') waterLogs!: any;
}
