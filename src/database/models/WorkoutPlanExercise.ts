import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, relation } from '@nozbe/watermelondb/decorators';

export default class WorkoutPlanExercise extends Model {
  static table = 'workout_plan_exercises';
  static associations = {
    workout_plan_days: { type: 'belongs_to', key: 'day_id' },
    exercises: { type: 'belongs_to', key: 'exercise_id' },
  } as const;

  @field('day_id') dayId!: string;
  @field('exercise_id') exerciseId!: string;
  @field('target_sets') targetSets!: number;
  @field('target_reps') targetReps!: number;
  @field('target_weight') targetWeight?: number;
  @field('rest_time_seconds') restTimeSeconds!: number;
  @field('sort_order') sortOrder!: number;

  @relation('workout_plan_days', 'day_id') planDay!: any;
  @relation('exercises', 'exercise_id') exercise!: any;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
