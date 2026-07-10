import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, relation, children } from '@nozbe/watermelondb/decorators';

export default class WorkoutSession extends Model {
  static table = 'workout_sessions';
  static associations = {
    workout_plans: { type: 'belongs_to', key: 'plan_id' },
    exercise_logs: { type: 'has_many', foreignKey: 'session_id' },
  } as const;

  @field('user_id') userId!: string;
  @field('plan_id') planId?: string;
  @field('start_time') startTime!: number;
  @field('end_time') endTime?: number;
  @field('duration_minutes') durationMinutes?: number;
  @field('total_volume') totalVolume?: number;
  @field('calories_burned') caloriesBurned?: number;
  @field('score') score?: number;
  @field('ai_feedback') aiFeedback?: string;

  @relation('workout_plans', 'plan_id') plan!: any;
  @children('exercise_logs') logs!: any;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
