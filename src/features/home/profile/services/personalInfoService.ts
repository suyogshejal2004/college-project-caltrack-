import { database } from '../../../../database';
import { Q } from '@nozbe/watermelondb';
import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import User from '../../../../database/models/User';
import { Logger } from '../../../../utils/logger';
import { UnitHelper } from '../../../../utils/UnitHelper';

export interface PersonalInfoData {
  id: string;
  firebaseUid: string;
  firstName: string;
  gender: string;
  birthday: string;
  profilePicture: string;
  // Always stored in base units (cm / kg) in the DB
  heightCm: number;
  heightUnit: string;       // user's preferred display unit
  weightKg: number;
  targetWeightKg: number;
  weightUnit: string;       // user's preferred display unit
  goals: string[];
  activityLevel: string;
  dietType: string;
  dailyCalories: number;
  dailyProtein: number;
  dailyCarbs: number;
  dailyFat: number;
}

/**
 * Step 1 – Try WatermelonDB (free, offline-first).
 * Step 2 – If not in local DB, pull from Firestore ONCE and cache locally.
 */
export const getPersonalInfo = async (): Promise<PersonalInfoData | null> => {
  try {
    const uid = auth().currentUser?.uid;
    if (!uid) return null;

    // ── 1. Read from WatermelonDB first (zero Firestore cost) ──────────────
    const users = await database.collections
      .get<User>('users')
      .query(Q.where('firebase_uid', uid))
      .fetch();

    if (users.length > 0) {
      return mapUserToInfo(users[0]);
    }

    // ── 2. One-time Firestore fallback ─────────────────────────────────────
    Logger.log('PersonalInfoService: not in WatermelonDB, fetching from Firestore…');
    const doc = await firestore().collection('users').doc(uid).get();
    let data = doc.data();

    if (!data) {
      const snap = await firestore()
        .collection('users')
        .where('firebase_uid', '==', uid)
        .limit(1)
        .get();
      if (snap.empty) return null;
      data = snap.docs[0].data();
    }

    await saveToWatermelon(uid, data!);
    return buildInfoFromFirestore(uid, data!);
  } catch (e) {
    Logger.error('PersonalInfoService.getPersonalInfo:', e);
    return null;
  }
};

/**
 * Saves to WatermelonDB first (instant), then pushes to Firestore (best-effort).
 * Always stores height in CM and weight in KG regardless of display unit.
 */
export const updatePersonalInfo = async (
  updates: {
    firstName?: string;
    gender?: string;
    birthday?: string;
    profilePicture?: string;
    /** Display value in the user's preferred unit */
    displayHeight?: number;
    heightUnit?: string;
    /** Display value in the user's preferred unit */
    displayWeight?: number;
    weightUnit?: string;
    goals?: string[];
    activityLevel?: string;
    dietType?: string;
    dailyCalories?: number;
    dailyProtein?: number;
    dailyCarbs?: number;
    dailyFat?: number;
  }
): Promise<boolean> => {
  try {
    const uid = auth().currentUser?.uid;
    if (!uid) return false;

    const users = await database.collections
      .get<User>('users')
      .query(Q.where('firebase_uid', uid))
      .fetch();

    if (users.length === 0) return false;

    // Convert display values to base units for storage
    const heightUnit = updates.heightUnit ?? 'cm';
    const weightUnit = updates.weightUnit ?? 'kg';
    const heightCm = updates.displayHeight !== undefined
      ? UnitHelper.height.toCm(updates.displayHeight, heightUnit as 'cm' | 'ft')
      : undefined;
    const weightKg = updates.displayWeight !== undefined
      ? UnitHelper.weight.toKg(updates.displayWeight, weightUnit as 'kg' | 'lbs')
      : undefined;

    // ── Write to WatermelonDB ─────────────────────────────────────────────
    await database.write(async () => {
      await users[0].update((u: any) => {
        if (updates.firstName !== undefined) u.firstName = updates.firstName;
        if (updates.gender !== undefined) u.gender = updates.gender;
        if (updates.birthday !== undefined) u.birthday = updates.birthday;
        if (updates.profilePicture !== undefined) u.profilePicture = updates.profilePicture;
        if (heightCm !== undefined) u.height = heightCm;               // stored as cm
        if (updates.heightUnit !== undefined) u.heightUnit = updates.heightUnit;
        if (weightKg !== undefined) u.currentWeight = weightKg;         // stored as kg
        if (updates.weightUnit !== undefined) u.weightUnit = updates.weightUnit;
        if (updates.goals !== undefined) u.goals = JSON.stringify(updates.goals);
        if (updates.activityLevel !== undefined) u.activityLevel = updates.activityLevel;
        if (updates.dietType !== undefined) u.dietType = updates.dietType;
        if (updates.dailyCalories !== undefined) u.dailyCalories = updates.dailyCalories;
        if (updates.dailyProtein !== undefined) u.dailyProtein = updates.dailyProtein;
        if (updates.dailyCarbs !== undefined) u.dailyCarbs = updates.dailyCarbs;
        if (updates.dailyFat !== undefined) u.dailyFat = updates.dailyFat;
      });
    });

    // ── Push to Firestore ─────────────────────────────────────────────────
    const fsUpdate: Record<string, any> = {};
    if (updates.firstName !== undefined) fsUpdate.first_name = updates.firstName;
    if (updates.gender !== undefined) fsUpdate.gender = updates.gender;
    if (updates.birthday !== undefined) fsUpdate.birthday = updates.birthday;
    if (updates.profilePicture !== undefined) fsUpdate.profile_picture = updates.profilePicture;
    if (heightCm !== undefined) fsUpdate.height = heightCm;
    if (updates.heightUnit !== undefined) fsUpdate.height_unit = updates.heightUnit;
    if (weightKg !== undefined) fsUpdate.current_weight = weightKg;
    if (updates.weightUnit !== undefined) fsUpdate.weight_unit = updates.weightUnit;
    if (updates.goals !== undefined) fsUpdate.goals = JSON.stringify(updates.goals);
    if (updates.activityLevel !== undefined) fsUpdate.activity_level = updates.activityLevel;
    if (updates.dietType !== undefined) fsUpdate.diet_type = updates.dietType;
    if (updates.dailyCalories !== undefined) fsUpdate.daily_calories = updates.dailyCalories;
    if (updates.dailyProtein !== undefined) fsUpdate.daily_protein = updates.dailyProtein;
    if (updates.dailyCarbs !== undefined) fsUpdate.daily_carbs = updates.dailyCarbs;
    if (updates.dailyFat !== undefined) fsUpdate.daily_fat = updates.dailyFat;

    if (Object.keys(fsUpdate).length > 0) {
      await firestore().collection('users').doc(uid).set(fsUpdate, { merge: true });
    }

    return true;
  } catch (e) {
    Logger.error('PersonalInfoService.updatePersonalInfo:', e);
    return false;
  }
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function mapUserToInfo(u: User): PersonalInfoData {
  let goals: string[] = [];
  try { goals = JSON.parse(u.goals || '[]'); } catch { goals = []; }
  return {
    id: u.id,
    firebaseUid: u.firebaseUid || '',
    firstName: u.firstName || '',
    gender: u.gender || '',
    birthday: u.birthday || '',
    profilePicture: u.profilePicture || '',
    heightCm: u.height || 0,         // stored as cm in DB
    heightUnit: u.heightUnit || 'cm',
    weightKg: u.currentWeight || 0,  // stored as kg in DB
    targetWeightKg: u.targetWeight || 0,
    weightUnit: u.weightUnit || 'kg',
    goals,
    activityLevel: u.activityLevel || '',
    dietType: u.dietType || '',
    dailyCalories: u.dailyCalories || 0,
    dailyProtein: u.dailyProtein || 0,
    dailyCarbs: u.dailyCarbs || 0,
    dailyFat: u.dailyFat || 0,
  };
}

function buildInfoFromFirestore(uid: string, d: Record<string, any>): PersonalInfoData {
  let goals: string[] = [];
  try { goals = JSON.parse(d.goals || '[]'); } catch { goals = []; }
  return {
    id: uid,
    firebaseUid: uid,
    firstName: d.first_name || '',
    gender: d.gender || '',
    birthday: d.birthday || '',
    profilePicture: d.profile_picture || '',
    heightCm: d.height || 0,
    heightUnit: d.height_unit || 'cm',
    weightKg: d.current_weight || 0,
    targetWeightKg: d.target_weight || 0,
    weightUnit: d.weight_unit || 'kg',
    goals,
    activityLevel: d.activity_level || '',
    dietType: d.diet_type || '',
    dailyCalories: d.daily_calories || 0,
    dailyProtein: d.daily_protein || 0,
    dailyCarbs: d.daily_carbs || 0,
    dailyFat: d.daily_fat || 0,
  };
}

async function saveToWatermelon(uid: string, d: Record<string, any>) {
  try {
    await database.write(async () => {
      await database.collections.get<any>('users').create((u: any) => {
        u.firebaseUid = uid;
        u.firstName = d.first_name || '';
        u.gender = d.gender || '';
        u.birthday = d.birthday || '';
        u.profilePicture = d.profile_picture || '';
        u.height = d.height || 0;              // already in cm from Firestore
        u.heightUnit = d.height_unit || 'cm';
        u.currentWeight = d.current_weight || 0; // already in kg from Firestore
        u.targetWeight = d.target_weight || 0;
        u.weightUnit = d.weight_unit || 'kg';
        u.goals = d.goals || '[]';
        u.activityLevel = d.activity_level || '';
        u.dietType = d.diet_type || '';
        u.dailyCalories = d.daily_calories || 0;
        u.dailyProtein = d.daily_protein || 0;
        u.dailyCarbs = d.daily_carbs || 0;
        u.dailyFat = d.daily_fat || 0;
        u.syncHealth = d.sync_health ?? false;
        u.onboardingComplete = d.onboarding_complete ?? false;
        u.budgetSetupComplete = d.budget_setup_complete ?? false;
      });
    });
    Logger.log('PersonalInfoService: hydrated WatermelonDB ✅');
  } catch (e) {
    Logger.error('PersonalInfoService.saveToWatermelon:', e);
  }
}
