import { database } from '../database/index';
import { Q } from '@nozbe/watermelondb';
import auth from '@react-native-firebase/auth';
import { Logger } from '../utils/logger';

/**
 * Gets the current user from the local WatermelonDB, scoped by Firebase UID.
 * Returns null if not logged in or if no local record exists yet.
 */
export const getLocalUser = async (): Promise<any | null> => {
  try {
    const uid = auth().currentUser?.uid;
    if (!uid) return null;
    const usersCollection = database.collections.get<any>('users');
    const users = await usersCollection
      .query(Q.where('firebase_uid', uid))
      .fetch();
    return users.length > 0 ? users[0] : null;
  } catch (error) {
    Logger.error('Failed to get local user', error);
    return null;
  }
};

/**
 * Checks the local database to see if the current user has finished onboarding.
 */
export const checkOnboardingStatus = async (): Promise<boolean> => {
  try {
    const uid = auth().currentUser?.uid;
    if (!uid) return false;
    const usersCollection = database.collections.get<any>('users');
    const users = await usersCollection
      .query(Q.where('firebase_uid', uid))
      .fetch();
    if (users.length > 0) {
      return users[0].onboardingComplete === true;
    }
    return false;
  } catch (error) {
    Logger.error('Failed to query DB for onboarding status', error);
    return false;
  }
};

/**
 * Marks the current user as finished in the DB.
 */
export const markOnboardingComplete = async (
  localDbId: string,
): Promise<void> => {
  try {
    const usersCollection = database.collections.get<any>('users');
    const existingUser = await usersCollection.find(localDbId);

    await database.write(async () => {
      await existingUser.update((user: any) => {
        user.onboardingComplete = true;
      });
    });
    Logger.log('Successfully marked onboarding as complete in DB!');
  } catch (error) {
    Logger.error('Failed to mark onboarding complete', error);
    throw error;
  }
};
