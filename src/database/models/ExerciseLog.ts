import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, relation } from '@nozbe/watermelondb/decorators';

export default class ExerciseLog extends Model {
  static table = 'exercise_logs';
  static associations = {
    workout_sessions: { type: 'belongs_to', key: 'session_id' },
    exercises: { type: 'belongs_to', key: 'exercise_id' },
  } as const;

  @field('session_id') sessionId!: string;
  @field('exercise_id') exerciseId!: string;
  @field('set_number') setNumber!: number;
  @field('reps_completed') repsCompleted!: number;
  @field('weight_used') weightUsed?: number;
  @field('rpe') rpe?: number;
  @field('is_pr') isPr!: boolean;

  @relation('workout_sessions', 'session_id') session!: any;
  @relation('exercises', 'exercise_id') exercise!: any;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
