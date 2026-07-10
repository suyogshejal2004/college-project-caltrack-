import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class WeightLog extends Model {
  static table = 'weight_logs';

  @field('user_id') userId!: string;
  @field('date') date!: string;         // 'YYYY-MM-DD'
  @field('weight_kg') weightKg!: number;
  @field('note') note!: string;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
