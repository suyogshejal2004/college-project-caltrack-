import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, relation } from '@nozbe/watermelondb/decorators';

export default class WaterLog extends Model {
  static table = 'water_logs';

  static associations = {
    daily_logs: { type: 'belongs_to', key: 'daily_log_id' },
  } as const;

  @field('daily_log_id') dailyLogId!: string;
  // Added v17: direct user scope
  @field('user_id') userId!: string;
  @field('ml') ml!: number;
  @field('time_str') timeStr!: string;
  @field('drink_name') drinkName!: string;
  @field('drink_emoji') drinkEmoji!: string;
  @field('hydration_pct') hydrationPct!: number;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
  
  @relation('daily_logs', 'daily_log_id') dailyLog!: any;
}
