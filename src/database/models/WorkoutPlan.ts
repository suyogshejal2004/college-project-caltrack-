import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, children } from '@nozbe/watermelondb/decorators';

export default class WorkoutPlan extends Model {
  static table = 'workout_plans';
  static associations = {
    workout_plan_days: { type: 'has_many', foreignKey: 'plan_id' },
    workout_sessions: { type: 'has_many', foreignKey: 'plan_id' },
  } as const;

  @field('user_id') userId!: string;
  @field('name') name!: string;
  @field('type') type!: string; // 'template' or 'custom'
  @field('is_active') isActive!: boolean;

  @children('workout_plan_days') days!: any;
  @children('workout_sessions') sessions!: any;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
