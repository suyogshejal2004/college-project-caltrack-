import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

/**
 * CustomFood — user-created food items.
 * Scoped by user_id (Firebase UID).
 * Mirrors the shape of the global 'foods' table so it can be
 * used interchangeably in food searches and food_log entries.
 */
export default class CustomFood extends Model {
  static table = 'custom_foods';

  @field('user_id')      userId!: string;      // Firebase UID
  @field('name')         name!: string;
  @field('emoji')        emoji!: string;
  @field('category')     category!: string;
  @field('base_unit')    baseUnit!: string;
  @field('base_qty')     baseQty!: number;

  // Macros (per base_qty of base_unit)
  @field('calories')      calories!: number;
  @field('protein')       protein!: number;
  @field('carbs')         carbs!: number;
  @field('fat')           fat!: number;

  // Default serving
  @field('serving_name')  servingName!: string;
  @field('serving_grams') servingGrams!: number;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
