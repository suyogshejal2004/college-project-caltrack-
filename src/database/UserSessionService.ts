/**
 * UserSessionService.ts
 *
 * Single source of truth for resolving the current user's Firebase UID
 * and fetching their WatermelonDB User record.
 *
 * Key rule: all personal data is scoped by the Firebase UID stored in
 * each table's user_id column — NOT the WatermelonDB row id.
 *
 * Usage in services:
 *   import { getCurrentFirebaseUid, getLocalUserByUid } from '../../database/UserSessionService';
 *   const uid = getCurrentFirebaseUid();
 *   if (!uid) return;
 *   const localUser = await getLocalUserByUid(uid);
 */
import auth from '@react-native-firebase/auth';
import { Q } from '@nozbe/watermelondb';
import { database } from './index';
import User from './models/User';
import { Logger } from '../utils/logger';

// ── UID resolution ────────────────────────────────────────────────────────────

/**
 * Returns the currently authenticated Firebase UID, or null if nobody is
 * signed in.  This is the value stored in every personal table's user_id
 * column — use this instead of a WatermelonDB row id.
 */
export function getCurrentFirebaseUid(): string | null {
  return auth().currentUser?.uid ?? null;
}

// ── WatermelonDB user record ──────────────────────────────────────────────────

/**
 * Fetches the WatermelonDB User row whose firebase_uid matches the given UID.
 * Returns null if no matching row exists (new device / fresh install).
 */
export async function getLocalUserByUid(uid: string): Promise<User | null> {
  try {
    const users = await database.collections
      .get<User>('users')
      .query(Q.where('firebase_uid', uid))
      .fetch();
    return users.length > 0 ? users[0] : null;
  } catch (error) {
    Logger.error('UserSessionService.getLocalUserByUid:', error);
    return null;
  }
}

/**
 * Convenience helper — resolves the current Firebase UID, then fetches the
 * matching WatermelonDB user.  Returns null if not logged in or not found.
 */
export async function getCurrentLocalUser(): Promise<User | null> {
  const uid = getCurrentFirebaseUid();
  if (!uid) return null;
  return getLocalUserByUid(uid);
}

// ── Session lifecycle hooks ───────────────────────────────────────────────────

/**
 * Call this after a successful Firebase login to ensure a User row exists
 * in WatermelonDB for this UID.
 *
 * - If a row already exists  → returns it immediately (returning user ✅)
 * - If no row exists         → returns null (caller handles onboarding flow)
 *
 * We intentionally do NOT create the row here because the onboarding flow
 * needs to collect profile data before the first write.
 */
export async function onUserLogin(uid: string): Promise<User | null> {
  try {
    const existing = await getLocalUserByUid(uid);
    if (existing) {
      Logger.log(`UserSessionService: Found existing local user for uid=${uid}`);
    } else {
      Logger.log(`UserSessionService: No local record for uid=${uid} — new user or new device`);
    }
    return existing;
  } catch (error) {
    Logger.error('UserSessionService.onUserLogin:', error);
    return null;
  }
}

/**
 * Call this on logout.
 * Does NOT touch WatermelonDB — the user's offline data is preserved
 * so they get instant data restoration on next login.
 *
 * The caller (AuthService) is responsible for clearing Zustand UI stores
 * and signing out of Firebase / Google.
 */
export function onUserLogout(): void {
  Logger.log('UserSessionService: Logout — WatermelonDB data preserved for all users');
  // Intentionally no-op on the database.
  // Auth token is cleared by AuthService → auth().signOut()
}
