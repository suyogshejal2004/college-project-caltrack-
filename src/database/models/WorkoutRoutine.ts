import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class WorkoutRoutine extends Model {
  static table = 'workout_routines';

  @field('user_id') userId!: string;
  @field('day_of_week') dayOfWeek!: string; // 'Monday', 'Tuesday', etc.
  @field('activities') activities!: string; // Stringified JSON array of planned activities

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
