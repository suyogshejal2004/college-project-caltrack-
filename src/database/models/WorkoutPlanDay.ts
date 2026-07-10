import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, relation, children } from '@nozbe/watermelondb/decorators';

export default class WorkoutPlanDay extends Model {
  static table = 'workout_plan_days';
  static associations = {
    workout_plans: { type: 'belongs_to', key: 'plan_id' },
    workout_plan_exercises: { type: 'has_many', foreignKey: 'day_id' },
  } as const;

  @field('plan_id') planId!: string;
  @field('day_name') dayName?: string;
  @field('day_of_week') dayOfWeek?: string;
  @field('notes') notes?: string;

  @relation('workout_plans', 'plan_id') plan!: any;
  @children('workout_plan_exercises') exercises!: any;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
