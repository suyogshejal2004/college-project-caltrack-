import { Database } from '@nozbe/watermelondb';
import SQLiteAdapter from '@nozbe/watermelondb/adapters/sqlite';

import schema from './schema';
import migrations from './migrations';
import User from './models/User';
import Food from './models/Food';
import DailyLog from './models/DailyLog';
import FoodLog from './models/FoodLog';
import Activity from './models/Activity';
import ActivityLog from './models/ActivityLog';
import StepLog from './models/StepLog';
import WeightLog from './models/WeightLog';
import WaterLog from './models/WaterLog';
import CustomFood from './models/CustomFood';
import Favorite from './models/Favorite';
import AiScan from './models/AiScan';
import WorkoutRoutine from './models/WorkoutRoutine';
import ProgressPhoto from './models/ProgressPhoto';
import Exercise from './models/Exercise';
import WorkoutPlan from './models/WorkoutPlan';
import WorkoutPlanDay from './models/WorkoutPlanDay';
import WorkoutPlanExercise from './models/WorkoutPlanExercise';
import WorkoutSession from './models/WorkoutSession';
import ExerciseLog from './models/ExerciseLog';

// 1. Create the adapter to the underlying SQLite database
const adapter = new SQLiteAdapter({
  schema,
  // Migrations preserve all existing user data when the schema version bumps.
  // WatermelonDB runs only the steps between the device's current version and
  // the latest version — existing rows are never deleted.
  migrations,
  jsi: true, // PRO TIP: Enable JSI for insane performance boosts on modern React Native!
  onSetUpError: error => {
    console.error('Database failed to load:', error);
  },
});

// 2. Instantiate the Database
export const database = new Database({
  adapter,
  modelClasses: [
    User,        // user profile — one row per firebase_uid
    Food,        // global food library (no user_id — shared across all users)
    DailyLog,    // one row per user per day
    FoodLog,     // food entries logged per meal
    Activity,    // global activity library (no user_id — shared)
    ActivityLog, // logged exercises per day
    StepLog,     // daily step / health data per user
    WeightLog,   // weigh-in log per user
    WaterLog,    // individual drink records per user
    CustomFood,  // user-created foods (v17)
    Favorite,    // saved food shortcuts (v17)
    AiScan,      // AI camera scan history (v17)
    WorkoutRoutine, // Custom weekly workout plan
    ProgressPhoto, // Physique progress photos
    Exercise,
    WorkoutPlan,
    WorkoutPlanDay,
    WorkoutPlanExercise,
    WorkoutSession,
    ExerciseLog,
  ],
});
