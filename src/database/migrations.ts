import { schemaMigrations, addColumns, createTable } from '@nozbe/watermelondb/Schema/migrations';

/**
 * WatermelonDB migrations — v16 → v17
 *
 * Rules:
 *  - addColumns()  → adds columns to existing tables, preserves all rows
 *  - createTable() → adds brand-new tables, no data loss
 *  - Never drop/rename columns in migrations (use isOptional for old cols)
 *
 * New columns on existing tables:
 *  food_logs     : user_id (for direct user-scoped queries without JOIN via daily_log)
 *  water_logs    : user_id
 *  activity_logs : user_id
 *
 * New tables:
 *  custom_foods  — user-created foods, scoped by user_id
 *  favorites     — saved food shortcuts, scoped by user_id
 *  ai_scans      — AI camera scan history, scoped by user_id
 */
export default schemaMigrations({
  migrations: [
    {
      toVersion: 17,
      steps: [
        // ── Extend food_logs with direct user_id ─────────────────────────────
        addColumns({
          table: 'food_logs',
          columns: [
            { name: 'user_id', type: 'string', isIndexed: true, isOptional: true },
          ],
        }),

        // ── Extend water_logs with direct user_id ────────────────────────────
        addColumns({
          table: 'water_logs',
          columns: [
            { name: 'user_id', type: 'string', isIndexed: true, isOptional: true },
          ],
        }),

        // ── Extend activity_logs with direct user_id ──────────────────────────
        addColumns({
          table: 'activity_logs',
          columns: [
            { name: 'user_id', type: 'string', isIndexed: true, isOptional: true },
          ],
        }),

        // ── New: custom_foods ─────────────────────────────────────────────────
        createTable({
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

        // ── New: favorites ────────────────────────────────────────────────────
        createTable({
          name: 'favorites',
          columns: [
            { name: 'user_id',     type: 'string', isIndexed: true },
            // food_ref_id points to foods.id OR custom_foods.id
            { name: 'food_ref_id', type: 'string', isIndexed: true },
            // 'global' = from foods table, 'custom' = from custom_foods
            { name: 'food_source', type: 'string' },
            // Snapshot — avoids JOIN on every render
            { name: 'name',        type: 'string' },
            { name: 'emoji',       type: 'string' },
            { name: 'calories',    type: 'number' },
            { name: 'created_at',  type: 'number' },
            { name: 'updated_at',  type: 'number' },
          ],
        }),

        // ── New: ai_scans ─────────────────────────────────────────────────────
        createTable({
          name: 'ai_scans',
          columns: [
            { name: 'user_id',        type: 'string', isIndexed: true },
            { name: 'date',           type: 'string', isIndexed: true }, // 'YYYY-MM-DD'
            { name: 'image_uri',      type: 'string', isOptional: true },
            // Stringified JSON — raw AI response
            { name: 'raw_response',   type: 'string', isOptional: true },
            // Stringified JSON array of detected food items
            { name: 'foods_detected', type: 'string' },
            { name: 'was_logged',     type: 'boolean' },
            { name: 'created_at',     type: 'number' },
            { name: 'updated_at',     type: 'number' },
          ],
        }),
      ],
    },
    {
      toVersion: 18,
      steps: [
        addColumns({
          table: 'daily_logs',
          columns: [
            { name: 'deleted_at', type: 'number', isOptional: true },
            { name: 'last_synced_at', type: 'number', isOptional: true },
            { name: 'device_id', type: 'string', isOptional: true },
          ],
        }),
        addColumns({
          table: 'food_logs',
          columns: [
            { name: 'deleted_at', type: 'number', isOptional: true },
            { name: 'last_synced_at', type: 'number', isOptional: true },
            { name: 'device_id', type: 'string', isOptional: true },
          ],
        }),
      ],
    },
    {
      toVersion: 19,
      steps: [
        addColumns({
          table: 'activities',
          columns: [
            { name: 'unit', type: 'string', isOptional: true },
          ],
        }),
      ],
    },
    {
      toVersion: 20,
      steps: [
        createTable({
          name: 'workout_routines',
          columns: [
            { name: 'user_id', type: 'string', isIndexed: true },
            { name: 'day_of_week', type: 'string', isIndexed: true },
            { name: 'activities', type: 'string' },
            { name: 'created_at', type: 'number' },
            { name: 'updated_at', type: 'number' },
          ],
        }),
        createTable({
          name: 'progress_photos',
          columns: [
            { name: 'user_id', type: 'string', isIndexed: true },
            { name: 'date', type: 'string', isIndexed: true },
            { name: 'front_image_uri', type: 'string', isOptional: true },
            { name: 'side_image_uri', type: 'string', isOptional: true },
            { name: 'back_image_uri', type: 'string', isOptional: true },
            { name: 'weight_at_time', type: 'number', isOptional: true },
            { name: 'ai_feedback', type: 'string', isOptional: true },
            { name: 'created_at', type: 'number' },
            { name: 'updated_at', type: 'number' },
          ],
        }),
      ],
    },
    {
      toVersion: 21,
      steps: [
        createTable({
          name: 'exercises',
          columns: [
            { name: 'name', type: 'string', isIndexed: true },
            { name: 'aliases', type: 'string', isOptional: true },
            { name: 'exercise_type', type: 'string', isOptional: true },
            { name: 'primary_muscle', type: 'string', isIndexed: true },
            { name: 'secondary_muscles', type: 'string', isOptional: true },
            { name: 'equipment', type: 'string' },
            { name: 'category', type: 'string' },
            { name: 'difficulty', type: 'string' },
            { name: 'force_type', type: 'string', isOptional: true },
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
        createTable({
          name: 'workout_plans',
          columns: [
            { name: 'user_id', type: 'string', isIndexed: true },
            { name: 'name', type: 'string' },
            { name: 'type', type: 'string' },
            { name: 'is_active', type: 'boolean' },
            { name: 'created_at', type: 'number' },
            { name: 'updated_at', type: 'number' },
          ],
        }),
        createTable({
          name: 'workout_plan_days',
          columns: [
            { name: 'plan_id', type: 'string', isIndexed: true },
            { name: 'day_name', type: 'string', isOptional: true },
            { name: 'day_of_week', type: 'string', isIndexed: true, isOptional: true },
            { name: 'notes', type: 'string', isOptional: true },
            { name: 'created_at', type: 'number' },
            { name: 'updated_at', type: 'number' },
          ],
        }),
        createTable({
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
        createTable({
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
        createTable({
          name: 'exercise_logs',
          columns: [
            { name: 'session_id', type: 'string', isIndexed: true },
            { name: 'exercise_id', type: 'string', isIndexed: true },
            { name: 'set_number', type: 'number' },
            { name: 'reps_completed', type: 'number' },
            { name: 'weight_used', type: 'number', isOptional: true },
            { name: 'rpe', type: 'number', isOptional: true },
            { name: 'is_pr', type: 'boolean' },
            { name: 'created_at', type: 'number' },
            { name: 'updated_at', type: 'number' },
          ],
        }),
      ],
    },
  ],
});
