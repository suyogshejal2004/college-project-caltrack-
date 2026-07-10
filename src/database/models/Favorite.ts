import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

/**
 * Favorite — a user's saved food shortcut.
 * food_ref_id points to either foods.id (food_source = 'global')
 * or custom_foods.id (food_source = 'custom').
 * Denormalized name/emoji/calories snapshot so the favorites list
 * renders without any table joins.
 */
export default class Favorite extends Model {
  static table = 'favorites';

  @field('user_id')     userId!: string;    // Firebase UID
  @field('food_ref_id') foodRefId!: string; // foods.id or custom_foods.id
  @field('food_source') foodSource!: string; // 'global' | 'custom'

  // Denormalized snapshot — fast renders, no JOIN needed
  @field('name')        name!: string;
  @field('emoji')       emoji!: string;
  @field('calories')    calories!: number;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
