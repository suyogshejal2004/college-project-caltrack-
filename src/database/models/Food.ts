import { Model } from '@nozbe/watermelondb';
import { field } from '@nozbe/watermelondb/decorators';

export default class Food extends Model {
  static table = 'foods';

  // Core Details
  @field('remote_id') remoteId!: string;
  @field('name') name!: string;
  @field('category') category!: string;
  @field('emoji') emoji!: string;

  // Base Metrics
  @field('base_unit') baseUnit!: string;
  @field('base_qty') baseQty!: number;

  // Macros
  @field('calories') calories!: number;
  @field('protein') protein!: number;
  @field('carbs') carbs!: number;
  @field('fat') fat!: number;

  // Micros
  @field('cholesterol') cholesterol!: number;
  @field('sodium') sodium!: number;
  @field('calcium') calcium!: number;
  @field('iron') iron!: number;
  @field('potassium') potassium!: number;

  // Serving
  @field('serving_name') servingName!: string;
  @field('serving_grams') servingGrams!: number;

  // Metadata (Stored as stringified JSON arrays)
  @field('search_terms') searchTerms!: string;
  @field('tags') tags!: string;
  @field('regions') regions!: string; // 🚨 ADD THIS LINE!
  @field('is_verified') isVerified!: boolean;
}
