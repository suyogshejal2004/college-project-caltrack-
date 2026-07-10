import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class StepLog extends Model {
  static table = 'step_logs';

  @field('user_id') userId!: string;
  @field('date') date!: string;              // 'YYYY-MM-DD'
  @field('steps') steps!: number;
  @field('goal') goal!: number;              // daily step goal e.g. 10000

  // ── Health Connect fields (added in schema v16) ───────────────────────────
  @field('active_calories') activeCalories!: number;      // kcal from exercise
  @field('total_calories') totalCalories!: number;        // kcal total (BMR + active)
  @field('distance_meters') distanceMeters!: number;      // meters walked/run
  @field('active_time_minutes') activeTimeMinutes!: number; // minutes of activity

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
