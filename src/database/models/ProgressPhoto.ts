import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class ProgressPhoto extends Model {
  static table = 'progress_photos';

  @field('user_id') userId!: string;
  @field('date') date!: string; // 'YYYY-MM-DD'
  @field('front_image_uri') frontImageUri!: string | null;
  @field('side_image_uri') sideImageUri!: string | null;
  @field('back_image_uri') backImageUri!: string | null;
  @field('weight_at_time') weightAtTime!: number | null;
  @field('ai_feedback') aiFeedback!: string | null;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
