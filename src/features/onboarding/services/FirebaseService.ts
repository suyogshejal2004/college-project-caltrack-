import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import { database } from '../../../database';
import { Logger } from '../../../utils/logger';

export const FirebaseService = {
  syncUserToFirebase: async (localUser: any) => {
    try {
      Logger.log('Syncing user to Firebase...', localUser.id);

      const currentUser = auth().currentUser;
      const docId = currentUser ? currentUser.uid : localUser.id;

      // Convert WatermelonDB model to a clean Javascript object
      const userData = {
        firebase_uid: currentUser ? currentUser.uid : null,
        first_name: localUser.firstName || '',
        gender: localUser.gender || '',
        birthday: localUser.birthday || '',
        height: localUser.height || 0,
        height_unit: localUser.heightUnit || 'cm',
        current_weight: localUser.currentWeight || 0,
        target_weight: localUser.targetWeight || 0,
        weight_unit: localUser.weightUnit || 'kg',
        goals: localUser.goals ? JSON.parse(localUser.goals) : [],
        activity_level: localUser.activityLevel || '',
        diet_type: localUser.dietType || '',

        // Macros
        daily_calories: localUser.dailyCalories || 0,
        daily_protein: localUser.dailyProtein || 0,
        daily_carbs: localUser.dailyCarbs || 0,
        daily_fat: localUser.dailyFat || 0,

        // Status
        onboarding_complete: true,
        budget_setup_complete: true, // They just completed it!
        updated_at: firestore.FieldValue.serverTimestamp(),
      };

      // Push to Firestore 'users' collection using their Firebase Auth ID (or local ID fallback)
      await firestore()
        .collection('users')
        .doc(docId)
        .set(userData, { merge: true });

      Logger.log('Successfully synced to Firebase!');
      return true;
    } catch (error) {
      Logger.error('Firebase Sync Failed:', error);
      throw error; // Let the UI handle the error
    }
  },

  syncFirebaseToLocalDb: async (firebaseData: any, uid: string) => {
    try {
      Logger.log('Syncing Firebase data to local WatermelonDB for UID:', uid);
      const usersCollection = database.collections.get<any>('users');
      
      await database.write(async () => {
        await usersCollection.create((user: any) => {
          user.firebaseUid = uid;
          user.firstName = firebaseData.first_name || '';
          user.gender = firebaseData.gender || '';
          user.birthday = firebaseData.birthday || '';
          user.height = firebaseData.height || 0;
          user.heightUnit = firebaseData.height_unit || 'cm';
          user.currentWeight = firebaseData.current_weight || 0;
          user.targetWeight = firebaseData.target_weight || 0;
          user.weightUnit = firebaseData.weight_unit || 'kg';
          user.goals = JSON.stringify(firebaseData.goals || []);
          user.activityLevel = firebaseData.activity_level || '';
          user.dietType = firebaseData.diet_type || '';
          user.dailyCalories = firebaseData.daily_calories || 0;
          user.dailyProtein = firebaseData.daily_protein || 0;
          user.dailyCarbs = firebaseData.daily_carbs || 0;
          user.dailyFat = firebaseData.daily_fat || 0;
          user.onboardingComplete = firebaseData.onboarding_complete || false;
          user.budgetSetupComplete = firebaseData.budget_setup_complete || false;
        });
      });
      Logger.log('Successfully synced Firebase to local DB!');
    } catch (error) {
      Logger.error('Failed to sync Firebase data to local DB:', error);
      throw error;
    }
  },
};
