import { Model } from '@nozbe/watermelondb';
import { field, date, readonly } from '@nozbe/watermelondb/decorators';

export default class Exercise extends Model {
  static table = 'exercises';

  @field('name') name!: string;
  @field('aliases') aliases?: string;
  @field('exercise_type') exerciseType?: string;
  @field('primary_muscle') primaryMuscle!: string;
  @field('secondary_muscles') secondaryMuscles?: string;
  @field('equipment') equipment!: string;
  @field('category') category!: string;
  @field('difficulty') difficulty!: string;
  @field('force_type') forceType?: string;
  @field('mechanic') mechanic?: string;
  @field('instructions') instructions?: string;
  @field('tips') tips?: string;
  @field('image_url') imageUrl?: string;
  @field('animation_url') animationUrl?: string;
  @field('calories_factor') caloriesFactor?: number;
  @field('is_custom') isCustom!: boolean;
  @field('is_archived') isArchived!: boolean;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}
