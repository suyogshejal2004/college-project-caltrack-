import { appSchema, tableSchema } from '@nozbe/watermelondb';

export default appSchema({
  version: 21,
  tables: [
    tableSchema({
      name: 'users',
      columns: [
        { name: 'sync_health', type: 'boolean' },
        { name: 'first_name', type: 'string', isOptional: true },
        { name: 'gender', type: 'string', isOptional: true },
        { name: 'profile_picture', type: 'string', isOptional: true },
        { name: 'onboarding_complete', type: 'boolean' },
        { name: 'birthday', type: 'string', isOptional: true },
        { name: 'height', type: 'number', isOptional: true },
        { name: 'height_unit', type: 'string', isOptional: true },
        { name: 'current_weight', type: 'number', isOptional: true },
        { name: 'target_weight', type: 'number', isOptional: true },
        { name: 'weight_unit', type: 'string', isOptional: true },
        { name: 'goals', type: 'string', isOptional: true }, // We will store '["lose_weight", "gain_muscle"]'
        { name: 'activity_level', type: 'string', isOptional: true },
        { name: 'diet_type', type: 'string', isOptional: true }, // ... previous columns
        // 🚨 ADD MACRO CALCULATIONS
        { name: 'daily_calories', type: 'number', isOptional: true },
        { name: 'daily_protein', type: 'number', isOptional: true },
        { name: 'daily_carbs', type: 'number', isOptional: true },
        { name: 'daily_fat', type: 'number', isOptional: true },
        { name: 'water_goal_ml', type: 'number', isOptional: true },
        { name: 'budget_setup_complete', type: 'boolean' },
        { name: 'firebase_uid', type: 'string' },
      ],
    }),
    // 🚨 2. THE GLOBAL FOOD DATABASE (Where your JSON goes!)
    tableSchema({
      name: 'foods',
      columns: [
        { name: 'remote_id', type: 'string', isIndexed: true }, // e.g., "food_rice_white"
        { name: 'name', type: 'string', isIndexed: true },      // Indexed for lightning fast search!
        { name: 'category', type: 'string', isIndexed: true },  
        { name: 'emoji', type: 'string' },
        { name: 'regions', type: 'string' }, // 🚨 ADD THIS LINE!
        // Base metrics (100g)
        { name: 'base_unit', type: 'string' },
        { name: 'base_qty', type: 'number' },
        
        // Macros
        { name: 'calories', type: 'number' },
        { name: 'protein', type: 'number' },
        { name: 'carbs', type: 'number' },
        { name: 'fat', type: 'number' },
        
        // Micros
        { name: 'cholesterol', type: 'number' },
        { name: 'sodium', type: 'number' },
        { name: 'calcium', type: 'number' },
        { name: 'iron', type: 'number' },
        { name: 'potassium', type: 'number' },

        // Default Serving
        { name: 'serving_name', type: 'string' },
        { name: 'serving_grams', type: 'number' },

        // Arrays (We will store these as stringified JSON: '["rice", "white rice"]')
        { name: 'search_terms', type: 'string' }, 
        { name: 'tags', type: 'string' },
        
        { name: 'is_verified', type: 'boolean' },
      ],
    }),

    // 🚨 3. THE DAILY TRACKER (One row per day per user)
    tableSchema({
      name: 'daily_logs',
      columns: [
        { name: 'user_id', type: 'string', isIndexed: true }, 
        { name: 'date', type: 'string', isIndexed: true },    // Format: 'YYYY-MM-DD'
        { name: 'calories_burned', type: 'number' },          
        { name: 'water_glasses', type: 'number' },
        { name: 'water_ml', type: 'number', isOptional: true },            
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
        { name: 'last_synced_at', type: 'number', isOptional: true },
        { name: 'device_id', type: 'string', isOptional: true },
      ],
    }),

    // 🚨 4. WHAT THE USER ACTUALLY ATE (Many rows per day)
    tableSchema({
      name: 'food_logs',
      columns: [
        { name: 'user_id', type: 'string', isIndexed: true, isOptional: true },    // Direct user scope (v17)
        { name: 'daily_log_id', type: 'string', isIndexed: true }, // Connects to the day
        { name: 'meal_type', type: 'string', isIndexed: true },    // 'Breakfast', 'Lunch'
        { name: 'food_id', type: 'string' },                       // Connects to the 'foods' table
        { name: 'name', type: 'string' },
        { name: 'emoji', type: 'string' },
        
        // The actual amount they ate
        { name: 'grams_eaten', type: 'number' },
        
        // The calculated macros for that specific portion
        { name: 'calories', type: 'number' },
        { name: 'protein', type: 'number' },
        { name: 'carbs', type: 'number' },
        { name: 'fat', type: 'number' },
        
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
        { name: 'last_synced_at', type: 'number', isOptional: true },
        { name: 'device_id', type: 'string', isOptional: true },
      ],
    }),
    // 🚨 5. GLOBAL ACTIVITY DATABASE
    tableSchema({
      name: 'activities',
      columns: [
        { name: 'remote_id', type: 'string', isIndexed: true },
        { name: 'name', type: 'string', isIndexed: true },
        { name: 'emoji', type: 'string' },
        { name: 'met', type: 'number' },
        { name: 'category', type: 'string', isIndexed: true },
        { name: 'unit', type: 'string', isOptional: true }, // Added in v19
        { name: 'search_terms', type: 'string' }, // Stringified array
        { name: 'tags', type: 'string' }, // e.g. custom_activity
        { name: 'is_verified', type: 'boolean' },
      ],
    }),

    // 🚨 6. WHAT THE USER ACTUALLY EXERCISED
    tableSchema({
      name: 'activity_logs',
      columns: [
        { name: 'user_id', type: 'string', isIndexed: true, isOptional: true },    // Direct user scope (v17)
        { name: 'daily_log_id', type: 'string', isIndexed: true },
        { name: 'activity_id', type: 'string' },
        { name: 'name', type: 'string' },
        { name: 'emoji', type: 'string' },
        
        { name: 'duration_minutes', type: 'number' },
        { name: 'calories_burned', type: 'number' },
        
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // 🚨 7. DAILY STEP LOG (one row per day per user)
    tableSchema({
      name: 'step_logs',
      columns: [
        { name: 'user_id', type: 'string', isIndexed: true },
        { name: 'date', type: 'string', isIndexed: true }, // 'YYYY-MM-DD'
        { name: 'steps', type: 'number' },
        { name: 'goal', type: 'number' },                 // e.g. 10000
        { name: 'active_calories', type: 'number' },      // kcal active (from HC)
        { name: 'total_calories', type: 'number' },       // kcal total (from HC)
        { name: 'distance_meters', type: 'number' },      // meters (from HC)
        { name: 'active_time_minutes', type: 'number' },  // minutes (from HC)
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // 🚨 8. WEIGHT LOG (one entry per weigh-in)
    tableSchema({
      name: 'weight_logs',
      columns: [
        { name: 'user_id', type: 'string', isIndexed: true },
        { name: 'date', type: 'string', isIndexed: true }, // 'YYYY-MM-DD'
        { name: 'weight_kg', type: 'number' },
        { name: 'note', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // 🚨 9. INDIVIDUAL WATER DRINK LOG
    tableSchema({
      name: 'water_logs',
      columns: [
        { name: 'user_id', type: 'string', isIndexed: true, isOptional: true },    // Direct user scope (v17)
        { name: 'daily_log_id', type: 'string', isIndexed: true },
        { name: 'ml', type: 'number' },
        { name: 'time_str', type: 'string' },
        { name: 'drink_name', type: 'string', isOptional: true },   // e.g. 'Water', 'Coffee'
        { name: 'drink_emoji', type: 'string', isOptional: true },  // e.g. '💧', '☕'
        { name: 'hydration_pct', type: 'number', isOptional: true }, // 0-100
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // 🚨 10. USER-CREATED CUSTOM FOODS
    tableSchema({
      name: 'custom_foods',
      columns: [
        { name: 'user_id',       type: 'string', isIndexed: true },
        { name: 'name',          type: 'string', isIndexed: true },
        { name: 'emoji',         type: 'string' },
        { name: 'category',      type: 'string' },
        { name: 'base_unit',     type: 'string' },
        { name: 'base_qty',      type: 'number' },
        { name: 'calories',      type: 'number' },
        { name: 'protein',       type: 'number' },
        { name: 'carbs',         type: 'number' },
        { name: 'fat',           type: 'number' },
        { name: 'serving_name',  type: 'string' },
        { name: 'serving_grams', type: 'number' },
        { name: 'created_at',    type: 'number' },
        { name: 'updated_at',    type: 'number' },
      ],
    }),

    // 🚨 11. FAVORITES (saved food shortcuts per user)
    tableSchema({
      name: 'favorites',
      columns: [
        { name: 'user_id',     type: 'string', isIndexed: true },
        // Points to foods.id OR custom_foods.id
        { name: 'food_ref_id', type: 'string', isIndexed: true },
        // 'global' = foods table | 'custom' = custom_foods table
        { name: 'food_source', type: 'string' },
        // Snapshot so renders don't need a JOIN
        { name: 'name',        type: 'string' },
        { name: 'emoji',       type: 'string' },
        { name: 'calories',    type: 'number' },
        { name: 'created_at',  type: 'number' },
        { name: 'updated_at',  type: 'number' },
      ],
    }),

    // 🚨 12. AI SCAN HISTORY (per user)
    tableSchema({
      name: 'ai_scans',
      columns: [
        { name: 'user_id',        type: 'string', isIndexed: true },
        { name: 'date',           type: 'string', isIndexed: true }, // 'YYYY-MM-DD'
        { name: 'image_uri',      type: 'string', isOptional: true },
        { name: 'raw_response',   type: 'string', isOptional: true }, // Stringified JSON
        { name: 'foods_detected', type: 'string' },                   // Stringified JSON array
        { name: 'was_logged',     type: 'boolean' },
        { name: 'created_at',     type: 'number' },
        { name: 'updated_at',     type: 'number' },
      ],
    }),

    // 🚨 13. WORKOUT ROUTINES (Weekly plan)
    tableSchema({
      name: 'workout_routines',
      columns: [
        { name: 'user_id', type: 'string', isIndexed: true },
        { name: 'day_of_week', type: 'string', isIndexed: true }, // 'Monday', 'Tuesday', etc.
        { name: 'activities', type: 'string' }, // Stringified JSON array of planned activities
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // 🚨 14. PROGRESS PHOTOS
    tableSchema({
      name: 'progress_photos',
      columns: [
        { name: 'user_id', type: 'string', isIndexed: true },
        { name: 'date', type: 'string', isIndexed: true }, // 'YYYY-MM-DD'
        { name: 'front_image_uri', type: 'string', isOptional: true },
        { name: 'side_image_uri', type: 'string', isOptional: true },
        { name: 'back_image_uri', type: 'string', isOptional: true },
        { name: 'weight_at_time', type: 'number', isOptional: true },
        { name: 'ai_feedback', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // 🚨 15. EXERCISES (Master DB)
    tableSchema({
      name: 'exercises',
      columns: [
        { name: 'name', type: 'string', isIndexed: true },
        { name: 'aliases', type: 'string', isOptional: true }, // comma separated aliases
        { name: 'exercise_type', type: 'string', isOptional: true }, // compound / isolation
        { name: 'primary_muscle', type: 'string', isIndexed: true },
        { name: 'secondary_muscles', type: 'string', isOptional: true },
        { name: 'equipment', type: 'string' },
        { name: 'category', type: 'string' },
        { name: 'difficulty', type: 'string' },
        { name: 'force_type', type: 'string', isOptional: true }, // push/pull
        { name: 'mechanic', type: 'string', isOptional: true },
        { name: 'instructions', type: 'string', isOptional: true },
        { name: 'tips', type: 'string', isOptional: true },
        { name: 'image_url', type: 'string', isOptional: true },
        { name: 'animation_url', type: 'string', isOptional: true },
        { name: 'calories_factor', type: 'number', isOptional: true },
        { name: 'is_custom', type: 'boolean' },
        { name: 'is_archived', type: 'boolean' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // 🚨 16. WORKOUT PLANS
    tableSchema({
      name: 'workout_plans',
      columns: [
        { name: 'user_id', type: 'string', isIndexed: true },
        { name: 'name', type: 'string' },
        { name: 'type', type: 'string' }, // 'template' or 'custom'
        { name: 'is_active', type: 'boolean' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // 🚨 17. WORKOUT PLAN DAYS
    tableSchema({
      name: 'workout_plan_days',
      columns: [
        { name: 'plan_id', type: 'string', isIndexed: true },
        { name: 'day_name', type: 'string', isOptional: true }, // e.g. "Push Day"
        { name: 'day_of_week', type: 'string', isIndexed: true, isOptional: true }, // Monday-Sunday
        { name: 'notes', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // 🚨 18. WORKOUT PLAN EXERCISES
    tableSchema({
      name: 'workout_plan_exercises',
      columns: [
        { name: 'day_id', type: 'string', isIndexed: true },
        { name: 'exercise_id', type: 'string', isIndexed: true },
        { name: 'target_sets', type: 'number' },
        { name: 'target_reps', type: 'number' },
        { name: 'target_weight', type: 'number', isOptional: true },
        { name: 'rest_time_seconds', type: 'number' },
        { name: 'sort_order', type: 'number' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // 🚨 19. WORKOUT SESSIONS (Completed Workouts)
    tableSchema({
      name: 'workout_sessions',
      columns: [
        { name: 'user_id', type: 'string', isIndexed: true },
        { name: 'plan_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'start_time', type: 'number' },
        { name: 'end_time', type: 'number', isOptional: true },
        { name: 'duration_minutes', type: 'number', isOptional: true },
        { name: 'total_volume', type: 'number', isOptional: true },
        { name: 'calories_burned', type: 'number', isOptional: true },
        { name: 'score', type: 'number', isOptional: true },
        { name: 'ai_feedback', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // 🚨 20. EXERCISE LOGS (Sets performed)
    tableSchema({
      name: 'exercise_logs',
      columns: [
        { name: 'session_id', type: 'string', isIndexed: true },
        { name: 'exercise_id', type: 'string', isIndexed: true },
        { name: 'set_number', type: 'number' },
        { name: 'reps_completed', type: 'number' },
        { name: 'weight_used', type: 'number', isOptional: true },
        { name: 'rpe', type: 'number', isOptional: true }, // Rate of perceived exertion 1-10
        { name: 'is_pr', type: 'boolean' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),
  ],
});
