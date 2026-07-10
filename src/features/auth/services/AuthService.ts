import auth from '@react-native-firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import firestore from '@react-native-firebase/firestore';
import { ScreenNames } from '../../../navigation/ScreenNames/ScreenNames';
import { Logger } from '../../../utils/logger';
import { resetAllUserStores } from '../../../store/resetStores';

// We will configure Google Sign-In dynamically inside the function to ensure the Activity is ready.
const WEB_CLIENT_ID = '152568858498-f0mbna62j12h8j73hcl40mf4e455va9c.apps.googleusercontent.com';

class AuthService {
  // ─── ERROR MAPPER ───
  private getErrorMessageKey(error: any): string {
    const code = error.code;
    switch (code) {
      case 'auth/invalid-email':
        return 'AuthErrors.invalidEmail';
      case 'auth/user-disabled':
        return 'AuthErrors.userDisabled';
      case 'auth/user-not-found':
        return 'AuthErrors.userNotFound';
      case 'auth/wrong-password':
        return 'AuthErrors.wrongPassword';
      case 'auth/email-already-in-use':
        return 'AuthErrors.emailInUse';
      case 'auth/weak-password':
        return 'AuthErrors.weakPassword';
      case 'auth/network-request-failed':
        return 'AuthErrors.networkRequestFailed';
      default:
        return 'AuthErrors.default';
    }
  }

  async googleLogin() {
    try {
      // 🚨 FIX: Configure right before signing in so the Android Activity is guaranteed to be attached
      GoogleSignin.configure({
        webClientId: WEB_CLIENT_ID,
      });

      // 🚨 FIX: Removed showPlayServicesUpdateDialog: true as it can cause "Current activity is null"
      await GoogleSignin.hasPlayServices();
      
      const response = await GoogleSignin.signIn();
      
      if (response.type === 'cancelled') {
        throw new Error('SIGN_IN_CANCELLED');
      }

      // v16 places idToken in response.data.idToken
      const idToken = response.data?.idToken || (response as any).idToken;
      
      if (!idToken) throw new Error('No ID token found in Google response.');
      const googleCredential = auth.GoogleAuthProvider.credential(idToken);
      return await auth().signInWithCredential(googleCredential);
    } catch (error: any) {
      Logger.error('GoogleSignin Failed:', error);
      if (error.message === 'SIGN_IN_CANCELLED') {
        throw new Error('AuthErrors.cancelled');
      }
      throw new Error(this.getErrorMessageKey(error));
    }
  }

  // ─── 2. GUEST LOGIN ───
  async guestLogin() {
    try {
      return await auth().signInAnonymously();
    } catch (error: any) {
      throw new Error(this.getErrorMessageKey(error));
    }
  }

  // ─── 3. EMAIL/PASSWORD LOGIN ───
  async loginWithEmail(email: string, pass: string) {
    try {
      return await auth().signInWithEmailAndPassword(email, pass);
    } catch (error: any) {
      throw new Error(this.getErrorMessageKey(error));
    }
  }

  // ─── 4. REGISTER ───
  async registerWithEmail(email: string, pass: string) {
    try {
      return await auth().createUserWithEmailAndPassword(email, pass);
    } catch (error: any) {
      throw new Error(this.getErrorMessageKey(error));
    }
  }

  // ─── 5. FORGOT PASSWORD ───
  async forgotPassword(email: string) {
    try {
      await auth().sendPasswordResetEmail(email);
    } catch (error: any) {
      throw new Error(this.getErrorMessageKey(error));
    }
  }

  // ─── 6. LOGOUT ───
  async logout() {
    try {
      // 1. Clear all user-scoped Zustand UI state first.
      //    WatermelonDB data is intentionally NOT cleared —
      //    offline data is preserved so the next login is instant.
      resetAllUserStores();

      // 2. Sign out of Firebase and Google
      await auth().signOut();
      try { await GoogleSignin.signOut(); } catch { /* Google sign-in may not be active */ }
    } catch (error: any) {
      throw new Error(this.getErrorMessageKey(error));
    }
  }

  // 🚨 7. CHECK AUTH STATUS (THIS WAS THE MISSING PIECE!) 🚨
  async checkAuthStatus(): Promise<boolean> {
    // Firebase auth() automatically knows if a user token is saved on the device
    return auth().currentUser !== null;
  }

  // ─── 8. SMART ROUTING ───
  async getPostLoginRoute(): Promise<string> {
    const currentUser = auth().currentUser;
    if (!currentUser) return ScreenNames.WelcomeScreen;

    try {
      // Fetch the user document using their Firebase UID
      const userDoc = await firestore().collection('users').doc(currentUser.uid).get();
      const data = userDoc.data();

      if (data) {
        if (data?.budget_setup_complete) {
          return ScreenNames.MainTabNavigator;
        } else if (data?.onboarding_complete) {
          return ScreenNames.ProcessingScreen;
        }
      } else {
        // Fallback: check if they exist by firebase_uid (for migrated accounts)
        const querySnapshot = await firestore()
          .collection('users')
          .where('firebase_uid', '==', currentUser.uid)
          .limit(1)
          .get();

        if (!querySnapshot.empty) {
          const data = querySnapshot.docs[0].data();
          if (data?.budget_setup_complete) {
            return ScreenNames.MainTabNavigator;
          } else if (data?.onboarding_complete) {
            return ScreenNames.ProcessingScreen;
          }
        }
      }
    } catch (error) {
      Logger.error('AuthService -> getPostLoginRoute failed:', error);
    }

    // Default: They have no data or haven't finished onboarding
    return ScreenNames.OnboardingMaster;
  }
}

export default new AuthService();
