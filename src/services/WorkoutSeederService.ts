import { database } from '../database';
import Exercise from '../database/models/Exercise';
import WorkoutPlan from '../database/models/WorkoutPlan';
import WorkoutPlanDay from '../database/models/WorkoutPlanDay';
import WorkoutPlanExercise from '../database/models/WorkoutPlanExercise';
import auth from '@react-native-firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Q } from '@nozbe/watermelondb';

const SEED_VERSION = '1.0.0'; // Bump this to force re-seed
const SEED_KEY = '@workout_db_seeded_version';

const CORE_EXERCISES = [
  { name: 'Barbell Bench Press', primaryMuscle: 'Chest', equipment: 'Barbell', category: 'Strength', difficulty: 'Intermediate', isCustom: false, isArchived: false },
  { name: 'Incline Dumbbell Press', primaryMuscle: 'Chest', equipment: 'Dumbbell', category: 'Strength', difficulty: 'Intermediate', isCustom: false, isArchived: false },
  { name: 'Push-ups', primaryMuscle: 'Chest', equipment: 'Bodyweight', category: 'Strength', difficulty: 'Beginner', isCustom: false, isArchived: false },
  { name: 'Barbell Squat', primaryMuscle: 'Legs', equipment: 'Barbell', category: 'Strength', difficulty: 'Intermediate', isCustom: false, isArchived: false },
  { name: 'Leg Press', primaryMuscle: 'Legs', equipment: 'Machine', category: 'Strength', difficulty: 'Beginner', isCustom: false, isArchived: false },
  { name: 'Romanian Deadlift', primaryMuscle: 'Legs', equipment: 'Barbell', category: 'Strength', difficulty: 'Advanced', isCustom: false, isArchived: false },
  { name: 'Pull-ups', primaryMuscle: 'Back', equipment: 'Bodyweight', category: 'Strength', difficulty: 'Intermediate', isCustom: false, isArchived: false },
  { name: 'Barbell Row', primaryMuscle: 'Back', equipment: 'Barbell', category: 'Strength', difficulty: 'Intermediate', isCustom: false, isArchived: false },
  { name: 'Lat Pulldown', primaryMuscle: 'Back', equipment: 'Cable', category: 'Strength', difficulty: 'Beginner', isCustom: false, isArchived: false },
  { name: 'Overhead Press', primaryMuscle: 'Shoulders', equipment: 'Barbell', category: 'Strength', difficulty: 'Intermediate', isCustom: false, isArchived: false },
  { name: 'Lateral Raises', primaryMuscle: 'Shoulders', equipment: 'Dumbbell', category: 'Strength', difficulty: 'Beginner', isCustom: false, isArchived: false },
  { name: 'Bicep Curls', primaryMuscle: 'Arms', equipment: 'Dumbbell', category: 'Strength', difficulty: 'Beginner', isCustom: false, isArchived: false },
  { name: 'Tricep Pushdown', primaryMuscle: 'Arms', equipment: 'Cable', category: 'Strength', difficulty: 'Beginner', isCustom: false, isArchived: false },
];

export const seedWorkoutDataIfNeeded = async () => {
  const uid = auth().currentUser?.uid || 'anonymous';
  
  const currentVersion = await AsyncStorage.getItem(SEED_KEY);
  if (currentVersion === SEED_VERSION) {
    return; // Already up to date
  }

  console.log('Seeding Master Exercise Database & Templates...');

  await database.write(async () => {
    const exerciseCollection = database.collections.get<Exercise>('exercises');
    
    // Seed Exercises with UPSERT-like behavior
    const exerciseRecords: Exercise[] = [];
    for (const ex of CORE_EXERCISES) {
      const existing = await exerciseCollection.query(Q.where('name', ex.name)).fetch();
      if (existing.length > 0) {
        exerciseRecords.push(existing[0]);
      } else {
        const record = await exerciseCollection.create((e) => {
          e.name = ex.name;
          e.primaryMuscle = ex.primaryMuscle;
          e.equipment = ex.equipment;
          e.category = ex.category;
          e.difficulty = ex.difficulty;
          e.isCustom = ex.isCustom;
          e.isArchived = ex.isArchived;
        });
        exerciseRecords.push(record);
      }
    }

    // Check if templates exist before creating
    const planCollection = database.collections.get<WorkoutPlan>('workout_plans');
    const existingPpl = await planCollection.query(Q.where('name', 'Push Pull Legs')).fetch();
    
    if (existingPpl.length === 0) {
      const dayCollection = database.collections.get<WorkoutPlanDay>('workout_plan_days');
      const planExerciseCollection = database.collections.get<WorkoutPlanExercise>('workout_plan_exercises');

      const pplPlan = await planCollection.create((p) => {
        p.userId = uid;
        p.name = 'Push Pull Legs';
        p.type = 'template';
        p.isActive = false;
      });

      const pushDay = await dayCollection.create((d) => {
        d.planId = pplPlan.id;
        d.dayName = 'Push Day';
        d.notes = 'Chest, Shoulders, Triceps';
      });

      const pushExercises = ['Barbell Bench Press', 'Overhead Press', 'Lateral Raises', 'Tricep Pushdown'];
      for (let i = 0; i < pushExercises.length; i++) {
        const exName = pushExercises[i];
        const exRecord = exerciseRecords.find(e => e.name === exName);
        if (exRecord) {
          await planExerciseCollection.create((pe) => {
            pe.dayId = pushDay.id;
            pe.exerciseId = exRecord.id;
            pe.targetSets = 3;
            pe.targetReps = 10;
            pe.restTimeSeconds = 90;
            pe.sortOrder = i;
          });
        }
      }
    }
  });

  await AsyncStorage.setItem(SEED_KEY, SEED_VERSION);
  console.log('Workout Database successfully seeded!');
};
