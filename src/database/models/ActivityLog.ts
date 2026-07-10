import { Model } from '@nozbe/watermelondb';
import { field, text, readonly, date, relation } from '@nozbe/watermelondb/decorators';

export default class ActivityLog extends Model {
  static table = 'activity_logs';

  @field('daily_log_id') dailyLogId!: string;
  // Added v17: direct user scope
  @field('user_id') userId!: string;
  @field('activity_id') activityId!: string;
  
  @text('name') name!: string;
  @text('emoji') emoji!: string;
  
  @field('duration_minutes') durationMinutes!: number;
  @field('calories_burned') caloriesBurned!: number;
  
  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;

  @relation('daily_logs', 'daily_log_id') dailyLog!: any;
}
