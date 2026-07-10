import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, text } from '@nozbe/watermelondb/decorators';

export default class User extends Model {
  static table = 'users';

  // The @field decorator links this class property directly to your schema column
  @field('firebase_uid') firebaseUid!: string;
  @field('first_name') firstName!: string;
  @field('sync_health') syncHealth!: boolean;
  @field('gender') gender!: string;
  @field('profile_picture') profilePicture!: string;
  @field('onboarding_complete') onboardingComplete!: boolean;
  @field('birthday') birthday!: string; // 🚨 NEW FIELDS
  @field('height') height!: number;
  @field('height_unit') heightUnit!: string;
  @field('current_weight') currentWeight!: number;
  @field('target_weight') targetWeight!: number;
  @field('weight_unit') weightUnit!: string;
  @field('goals') goals!: string;
  @field('activity_level') activityLevel!: string;
  @field('diet_type') dietType!: string;
  @field('daily_calories') dailyCalories!: number;
  @field('daily_protein') dailyProtein!: number;
  @field('daily_carbs') dailyCarbs!: number;
  @field('daily_fat') dailyFat!: number;
  @field('water_goal_ml') waterGoalMl!: number;
  @field('budget_setup_complete') budgetSetupComplete!: boolean;
}
