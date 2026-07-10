import firestore from '@react-native-firebase/firestore';
import { Logger } from './logger';

/**
 * Wipes all user-specific data from Firestore.
 * Does not delete the Firebase Auth user.
 */
export const wipeAllCloudData = async (uid: string) => {
  if (!uid) return;
  try {
    const batch = firestore().batch();

    // 1. Delete main user profile document
    const userRef = firestore().collection('users').doc(uid);
    batch.delete(userRef);

    // 2. Query and delete requested_foods belonging to this user
    // Depending on the field name used (e.g. userId or user_id)
    // We will query userId here. Adjust if it uses a different field.
    const requestedFoodsSnapshot = await firestore()
      .collection('requested_foods')
      .where('userId', '==', uid)
      .get();
      
    requestedFoodsSnapshot.forEach((doc) => {
      batch.delete(doc.ref);
    });

    // Commit the batch
    await batch.commit();
    Logger.info(`Wiped all cloud data for user: ${uid}`);
  } catch (error) {
    Logger.error('Error wiping cloud data', error);
    throw error;
  }
};
