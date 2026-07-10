import { getLocalUser } from '../../../services/UserService';
import AuthService from './AuthService';
import { Logger } from '../../../utils/logger';
import { ScreenNames } from '../../../navigation/ScreenNames/ScreenNames';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import { FirebaseService } from '../../onboarding/services/FirebaseService';
import { seedWorkoutDataIfNeeded } from '../../../services/WorkoutSeederService';

export const determineInitialRoute = async (): Promise<string> => {
  try {
    Logger.log('SplashService: Bootstrapping app & checking states...');

    const isUserLoggedIn = await AuthService.checkAuthStatus();

    // SCENARIO 1: Brand new user (Not logged in)
    if (!isUserLoggedIn) {
      Logger.log('SplashService: User not logged in, routing to WelcomeScreen');
      return ScreenNames.WelcomeScreen;
    }

    // SCENARIO 2: Check local database
    const localUser = await getLocalUser();
    if (localUser) {
      Logger.log('SplashService: Found local user DB data');
      
      // Async fire-and-forget seeding
      seedWorkoutDataIfNeeded().catch(e => console.error('Seeding failed', e));

      if (localUser.budgetSetupComplete) {
        return ScreenNames.MainTabNavigator;
      }
      if (localUser.onboardingComplete) {
        return ScreenNames.ProcessingScreen;
      }
      return ScreenNames.OnboardingMaster;
    }

    // SCENARIO 3: NO local data. Check Firebase for offline sync
    Logger.log('SplashService: No local DB found. Checking Firebase...');
    const currentUser = auth().currentUser;
    
    if (currentUser) {
      let userDoc = await firestore().collection('users').doc(currentUser.uid).get();

      // Fallback check for migrated accounts
      if (!userDoc.exists) {
        const querySnapshot = await firestore()
          .collection('users')
          .where('firebase_uid', '==', currentUser.uid)
          .limit(1)
          .get();
        if (!querySnapshot.empty) {
          userDoc = querySnapshot.docs[0];
        }
      }

      // If Firebase data exists, sync it locally and route
      const data = userDoc.data();
      if (data) {
        Logger.log('SplashService: Found Firebase data. Syncing to local DB...');
        await FirebaseService.syncFirebaseToLocalDb(data, currentUser.uid);

        if (data?.budget_setup_complete) {
          return ScreenNames.MainTabNavigator;
        }
        if (data?.onboarding_complete) {
          return ScreenNames.ProcessingScreen;
        }
        return ScreenNames.OnboardingMaster;
      }
    }

    // SCENARIO 4: Completely fresh user (Logged in, but no DB/Firebase data)
    Logger.log('SplashService: No Firebase data found. Fresh user.');
    return ScreenNames.OnboardingMaster;
  } catch (error) {
    Logger.error('SplashService: Failed to determine route', error);
    return ScreenNames.WelcomeScreen;
  }
};
