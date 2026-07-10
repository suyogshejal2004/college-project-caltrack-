/**
 * HealthConnectService.ts
 *
 * Centralized service for reading fitness data from Android Health Connect.
 * Provides: Steps, Active Calories, Total Calories, Distance, Active Time.
 *
 * ── SDK Status constants (react-native-health-connect) ─────────────────────
 *   1 = SDK_UNAVAILABLE                          (Health Connect not installed)
 *   2 = SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED (needs Play Store update)
 *   3 = SDK_AVAILABLE ✅
 *
 * ── Common reasons for all-zero data (SDK available but no records) ─────────
 *   • No fitness app (Google Fit / Samsung Health) connected to Health Connect
 *   • Built-in step sensor hasn't synced to HC yet (can take several minutes)
 *   • Permissions granted but device hasn't recorded any steps today
 *   • Health Connect "Connected apps" is empty → open HC app → Manage data
 */

import {
  initialize,
  requestPermission,
  getGrantedPermissions,
  readRecords,
  getSdkStatus,
  openHealthConnectSettings,
} from 'react-native-health-connect';
import { Linking } from 'react-native';
import { Logger } from '../utils/logger';

// ── SDK Status constants ──────────────────────────────────────────────────────
const SDK_UNAVAILABLE                        = 1;
const SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED = 2;
const SDK_AVAILABLE                          = 3;

/** Play Store URL to install / update Health Connect */
const HC_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata';

// ── Types ─────────────────────────────────────────────────────────────────────

export type HCSdkState =
  | 'available'        // status 3 — ready
  | 'not_installed'    // status 1 — Health Connect not installed
  | 'update_required'  // status 2 — HC needs Play Store update
  | 'unknown';         // error reading status

export interface DayFitnessData {
  steps: number;
  activeCalories: number;    // kcal from exercise (ActiveCaloriesBurned)
  totalCalories: number;     // kcal total including BMR (TotalCaloriesBurned)
  distanceMeters: number;    // meters walked/run (Distance)
  activeTimeMinutes: number; // minutes from ExerciseSessions
  dataAvailable: boolean;    // false = HC unavailable or init failed
  sdkState: HCSdkState;
  permissionsGranted: string[];     // list of granted record types
  recordCounts: Record<string, number>; // how many records found per type
}

const EMPTY = (sdkState: HCSdkState = 'unknown'): DayFitnessData => ({
  steps: 0, activeCalories: 0, totalCalories: 0,
  distanceMeters: 0, activeTimeMinutes: 0,
  dataAvailable: false, sdkState,
  permissionsGranted: [], recordCounts: {},
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function todayRange() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  return {
    operator: 'between' as const,
    startTime: midnight.toISOString(),
    endTime: now.toISOString(),
  };
}

/** Sum a typed Health Connect value field from an array of records */
function sumField(records: any[], field: string): number {
  let total = 0;
  for (const r of records) {
    const val = r[field];
    if (typeof val === 'number') {
      total += val;
    } else if (val && typeof val.inKilocalories === 'number') {
      total += val.inKilocalories;
    } else if (val && typeof val.inMeters === 'number') {
      total += val.inMeters;
    } else if (val && typeof val.inSeconds === 'number') {
      total += val.inSeconds;
    }
  }
  return total;
}

/**
 * Calculate fitness metrics from step count when Health Connect doesn't
 * provide them (returns 0).
 *
 * Formulas used:
 *  • Distance    = steps × stride_length (avg 0.762 m per step)
 *  • Active time = steps ÷ 100 min      (avg walking cadence ~100 steps/min)
 *  • Active cal  = steps × MET_factor    (MET 3.5 walk × weight_kg × time_hr ÷ 200)
 *                  Simplified: steps × 0.04 for ~70 kg person
 *                  With weight: steps × (weight_kg / 70) × 0.04
 *  • Total cal   = active_cal + resting_cal_during_active_time
 *                  Resting ≈ BMR_per_minute × active_minutes
 *                  BMR ≈ weight_kg × 1.1 kcal/min (rough Mifflin–St Jeor simplified)
 *
 * @param steps       Step count
 * @param weightKg    User body weight (default 70 kg)
 */
export interface CalculatedMetrics {
  activeCalories: number;
  totalCalories: number;
  distanceMeters: number;
  activeTimeMinutes: number;
  isEstimated: true;  // flag so UI can show "~" prefix
}

export function calculateFromSteps(
  steps: number,
  weightKg: number = 70,
): CalculatedMetrics {
  if (steps <= 0) {
    return { activeCalories: 0, totalCalories: 0, distanceMeters: 0, activeTimeMinutes: 0, isEstimated: true };
  }

  // Average stride length: 0.762 m (standard fitness formula)
  const distanceMeters = Math.round(steps * 0.762);

  // Walking cadence ~100 steps/min → active time in minutes
  const activeTimeMinutes = Math.round(steps / 100);

  // Active calories using MET formula:
  //   MET for walking ≈ 3.5
  //   Cal/min = MET × weight_kg × 3.5 / 200
  //   Total active cal = Cal/min × active_minutes
  const calPerMin = (3.5 * weightKg * 3.5) / 200;
  const activeCalories = Math.round(calPerMin * activeTimeMinutes);

  // Resting/BMR calories during active time
  //   BMR ≈ 1 kcal/kg/hour → kcal/min = weight_kg / 60
  const bmrPerMin = weightKg / 60;
  const restingCalDuringActivity = Math.round(bmrPerMin * activeTimeMinutes);

  // Total = active (net) + resting portion
  const totalCalories = activeCalories + restingCalDuringActivity;

  return { activeCalories, totalCalories, distanceMeters, activeTimeMinutes, isEstimated: true };
}

// ── Main Service ──────────────────────────────────────────────────────────────

export const HealthConnectService = {

  /** Returns the SDK availability state */
  async getSdkState(): Promise<HCSdkState> {
    try {
      const status = await getSdkStatus();
      Logger.log('[HC] Raw getSdkStatus():', status,
        status === SDK_AVAILABLE ? '→ SDK_AVAILABLE ✅' :
        status === SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED ? '→ UPDATE_REQUIRED ⚠️' :
        '→ SDK_UNAVAILABLE ❌'
      );
      if (status === SDK_AVAILABLE) return 'available';
      if (status === SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'update_required';
      if (status === SDK_UNAVAILABLE) return 'not_installed';
      return 'unknown';
    } catch (e) {
      Logger.error('[HC] getSdkState error:', e);
      return 'unknown';
    }
  },

  /** Opens Play Store so user can install/update Health Connect */
  async openPlayStoreForHealthConnect(): Promise<void> {
    try { await Linking.openURL(HC_PLAY_STORE_URL); }
    catch (e) { Logger.error('[HC] Could not open Play Store:', e); }
  },

  /** Opens the Health Connect app (connected apps / data management) */
  openHealthConnectSettings(): void { openHealthConnectSettings(); },

  /**
   * Request all required permissions.
   * Must be called after SDK is confirmed available.
   * Returns list of granted record types.
   */
  async setupAndRequestPermissions(): Promise<string[]> {
    try {
      Logger.log('[HC] Calling initialize()…');
      const initialized = await initialize();
      Logger.log('[HC] initialize() result:', initialized);

      if (!initialized) {
        Logger.warn('[HC] initialize() returned false — cannot request permissions.');
        return [];
      }

      Logger.log('[HC] Requesting permissions…');
      const granted = await requestPermission([
        { accessType: 'read', recordType: 'Steps' },
        { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
        { accessType: 'read', recordType: 'TotalCaloriesBurned' },
        { accessType: 'read', recordType: 'Distance' },
        { accessType: 'read', recordType: 'ExerciseSession' },
      ]);

      const grantedTypes = granted.map((p: any) => p.recordType).filter(Boolean);
      Logger.log('[HC] Permissions granted:', grantedTypes.length > 0 ? grantedTypes : '⚠️ NONE');
      return grantedTypes;
    } catch (e) {
      Logger.error('[HC] setupAndRequestPermissions error:', e);
      return [];
    }
  },

  /**
   * Read today's full fitness data from Health Connect.
   *
   * Detailed logs will show:
   *  • Which permissions are currently granted
   *  • How many records were found for each data type
   *  • The computed totals
   *  • A diagnosis if all data is zero
   */
  async readTodayData(): Promise<DayFitnessData> {
    try {
      // ── 1. Check SDK availability ─────────────────────────────────────────
      const sdkState = await this.getSdkState();
      if (sdkState !== 'available') {
        Logger.warn(`[HC] readTodayData → SDK not available (${sdkState}). Skipping read.`);
        return EMPTY(sdkState);
      }

      // ── 2. Initialize ────────────────────────────────────────────────────
      Logger.log('[HC] Calling initialize()…');
      const initialized = await initialize();
      Logger.log('[HC] initialize() result:', initialized);
      if (!initialized) return EMPTY('unknown');

      // ── 3. Check currently granted permissions ──────────────────────────
      Logger.log('[HC] Checking granted permissions…');
      const allGranted = await getGrantedPermissions();
      const grantedTypes = allGranted.map((p: any) => p.recordType).filter(Boolean);
      Logger.log('[HC] Currently granted permissions:', grantedTypes.length > 0 ? grantedTypes : '⚠️ NONE GRANTED');

      if (grantedTypes.length === 0) {
        Logger.warn('[HC] No permissions granted — cannot read any data.');
        return { ...EMPTY('available'), permissionsGranted: [] };
      }

      // ── 4. Build time range filter ────────────────────────────────────────
      const range = todayRange();
      Logger.log(`[HC] Reading data for range: ${range.startTime} → ${range.endTime}`);

      // ── 5. Fetch all record types in parallel ─────────────────────────────
      Logger.log('[HC] Fetching Steps, ActiveCaloriesBurned, TotalCaloriesBurned, Distance, ExerciseSession…');
      const [stepsRes, activeCalRes, totalCalRes, distRes, exerciseRes] = await Promise.allSettled([
        readRecords('Steps',                { timeRangeFilter: range }),
        readRecords('ActiveCaloriesBurned', { timeRangeFilter: range }),
        readRecords('TotalCaloriesBurned',  { timeRangeFilter: range }),
        readRecords('Distance',             { timeRangeFilter: range }),
        readRecords('ExerciseSession',      { timeRangeFilter: range }),
      ]);

      // ── 6. Log record counts ──────────────────────────────────────────────
      const stepCount    = stepsRes.status    === 'fulfilled' ? stepsRes.value.records.length : 0;
      const actCalCount  = activeCalRes.status === 'fulfilled' ? activeCalRes.value.records.length : 0;
      const totCalCount  = totalCalRes.status  === 'fulfilled' ? totalCalRes.value.records.length : 0;
      const distCount    = distRes.status      === 'fulfilled' ? distRes.value.records.length : 0;
      const exerciseCount = exerciseRes.status === 'fulfilled' ? exerciseRes.value.records.length : 0;

      Logger.log('[HC] Record counts today →',
        `Steps:${stepCount}`,
        `ActiveCal:${actCalCount}`,
        `TotalCal:${totCalCount}`,
        `Distance:${distCount}`,
        `Exercise:${exerciseCount}`
      );

      // Log errors for any failed reads
      if (stepsRes.status    === 'rejected') Logger.error('[HC] Steps read failed:', stepsRes.reason);
      if (activeCalRes.status === 'rejected') Logger.error('[HC] ActiveCal read failed:', activeCalRes.reason);
      if (totalCalRes.status  === 'rejected') Logger.error('[HC] TotalCal read failed:', totalCalRes.reason);
      if (distRes.status      === 'rejected') Logger.error('[HC] Distance read failed:', distRes.reason);
      if (exerciseRes.status  === 'rejected') Logger.error('[HC] Exercise read failed:', exerciseRes.reason);

      // Log first record of each type for debugging field names
      if (stepsRes.status === 'fulfilled' && stepsRes.value.records.length > 0) {
        Logger.log('[HC] Sample Steps record:', JSON.stringify(stepsRes.value.records[0]));
      }
      if (activeCalRes.status === 'fulfilled' && activeCalRes.value.records.length > 0) {
        Logger.log('[HC] Sample ActiveCal record:', JSON.stringify(activeCalRes.value.records[0]));
      }
      if (distRes.status === 'fulfilled' && distRes.value.records.length > 0) {
        Logger.log('[HC] Sample Distance record:', JSON.stringify(distRes.value.records[0]));
      }

      // ── 7. Compute totals ──────────────────────────────────────────────────
      const steps         = stepsRes.status    === 'fulfilled' ? sumField(stepsRes.value.records, 'count') : 0;
      const activeCalories = activeCalRes.status === 'fulfilled' ? sumField(activeCalRes.value.records, 'energy') : 0;
      const totalCalories  = totalCalRes.status  === 'fulfilled' ? sumField(totalCalRes.value.records, 'energy') : 0;
      const distanceMeters = distRes.status      === 'fulfilled' ? sumField(distRes.value.records, 'distance') : 0;

      let activeTimeMinutes = 0;
      if (exerciseRes.status === 'fulfilled') {
        for (const session of exerciseRes.value.records) {
          const s = new Date(session.startTime).getTime();
          const e = new Date(session.endTime).getTime();
          activeTimeMinutes += (e - s) / 60000;
        }
      }

      // ── 8. Diagnosis log if all zeros ─────────────────────────────────────
      if (steps === 0 && activeCalories === 0 && distanceMeters === 0) {
        Logger.warn(
          '[HC] ⚠️ All fitness data is ZERO. Possible causes:\n' +
          '  1. No fitness app connected to Health Connect (open HC app → Connected apps)\n' +
          '  2. Built-in step counter hasn\'t synced to HC yet (can take 5–15 min)\n' +
          '  3. No physical activity recorded today\n' +
          '  4. Permissions granted but data source is not writing to HC'
        );
      }

      const result: DayFitnessData = {
        steps:              Math.round(steps),
        activeCalories:     Math.round(activeCalories),
        totalCalories:      Math.round(totalCalories),
        distanceMeters:     Math.round(distanceMeters),
        activeTimeMinutes:  Math.round(activeTimeMinutes),
        dataAvailable:      true,
        sdkState:           'available',
        permissionsGranted: grantedTypes,
        recordCounts: {
          Steps: stepCount,
          ActiveCaloriesBurned: actCalCount,
          TotalCaloriesBurned: totCalCount,
          Distance: distCount,
          ExerciseSession: exerciseCount,
        },
      };

      Logger.log('[HC] ✅ Final result:', JSON.stringify(result));
      return result;

    } catch (e) {
      Logger.error('[HC] readTodayData unexpected error:', e);
      return EMPTY('unknown');
    }
  },

  /** Format meters → human-readable distance string */
  formatDistance(meters: number): string {
    if (meters === 0) return '0 m';
    if (meters < 1000) return `${meters} m`;
    return `${(meters / 1000).toFixed(2)} km`;
  },

  /** Format minutes → Xh Ym */
  formatActiveTime(minutes: number): string {
    if (minutes < 1) return '0 min';
    if (minutes < 60) return `${minutes} min`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  },
};
