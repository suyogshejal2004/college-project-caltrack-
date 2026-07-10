import firestore from '@react-native-firebase/firestore';
import auth from '@react-native-firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Logger } from '../utils/logger';

export interface CommunityStats {
  totalBugReports: number;
  totalFixedBugs: number;
  rewardedUsers: number;
}

export interface UserContribution {
  aiCredits: number;
  bugReportsSubmitted: number;
  validBugsAccepted: number;
  majorBugsAccepted: number;
  criticalBugsAccepted: number;
}

export interface Contributor {
  uid: string;
  displayName: string;
  acceptedReports: number;
  profilePicture: string;
}

const AI_CREDITS_CACHE_KEY = '@ai_credits';
const AI_CREDITS_DEFAULT = 3;

class ContributorService {
  async getCommunityStats(): Promise<CommunityStats> {
    try {
      const doc = await firestore().doc('app_stats/community').get();
      if (doc.exists) {
        return doc.data() as CommunityStats;
      }
    } catch (e) {
      Logger.error('[ContributorService] Failed to fetch community stats', e);
    }
    return { totalBugReports: 0, totalFixedBugs: 0, rewardedUsers: 0 };
  }

  async getUserContribution(): Promise<UserContribution | null> {
    try {
      const uid = auth().currentUser?.uid;
      if (!uid) return null;

      const doc = await firestore().doc(`users/${uid}`).get();
      if (doc.exists) {
        const data = doc.data();
        
        // Update local AI Credits Cache silently
        const credits = data?.aiCredits ?? AI_CREDITS_DEFAULT;
        await AsyncStorage.setItem(AI_CREDITS_CACHE_KEY, credits.toString());

        return {
          aiCredits: credits,
          bugReportsSubmitted: data?.bugReportsSubmitted || 0,
          validBugsAccepted: data?.validBugsAccepted || 0,
          majorBugsAccepted: data?.majorBugsAccepted || 0,
          criticalBugsAccepted: data?.criticalBugsAccepted || 0,
        };
      } else {
        await AsyncStorage.setItem(AI_CREDITS_CACHE_KEY, AI_CREDITS_DEFAULT.toString());
      }
    } catch (e) {
      Logger.error('[ContributorService] Failed to fetch user contribution', e);
    }
    return null;
  }

  async getTopContributors(limit: number = 10): Promise<Contributor[]> {
    try {
      const snapshot = await firestore()
        .collection('users')
        .where('validBugsAccepted', '>', 0)
        .orderBy('validBugsAccepted', 'desc')
        .limit(limit)
        .get();

      return snapshot.docs.map(doc => ({
        uid: doc.id,
        displayName: doc.data().firstName || doc.data().displayName || 'Anonymous',
        profilePicture: doc.data().profilePicture || '',
        acceptedReports: doc.data().validBugsAccepted || 0,
      })) as Contributor[];
    } catch (e) {
      Logger.error('[ContributorService] Failed to fetch top contributors', e);
      return [];
    }
  }

  // --- AI Credits Local/Remote Handling ---

  async getAiCredits(): Promise<number> {
    try {
      const cached = await AsyncStorage.getItem(AI_CREDITS_CACHE_KEY);
      if (cached !== null) {
        return parseInt(cached, 10);
      }
      
      const contribution = await this.getUserContribution();
      return contribution?.aiCredits ?? AI_CREDITS_DEFAULT;
    } catch (e) {
      Logger.error('[ContributorService] Failed to get AI credits', e);
      return AI_CREDITS_DEFAULT;
    }
  }

  async consumeAiCredit(amount: number = 1): Promise<boolean> {
    try {
      const uid = auth().currentUser?.uid;
      if (!uid) return false;

      let success = false;
      let finalCredits = 0;

      await firestore().runTransaction(async (transaction) => {
        const userRef = firestore().doc(`users/${uid}`);
        const doc = await transaction.get(userRef);
        
        const currentServerCredits = doc.exists ? (doc.data()?.aiCredits ?? AI_CREDITS_DEFAULT) : AI_CREDITS_DEFAULT;
        
        if (currentServerCredits < amount) {
          throw new Error('Insufficient AI Credits');
        }

        finalCredits = currentServerCredits - amount;
        transaction.set(userRef, { aiCredits: finalCredits }, { merge: true });
        success = true;
      });

      if (success) {
        await AsyncStorage.setItem(AI_CREDITS_CACHE_KEY, finalCredits.toString());
        return true;
      }
      return false;
    } catch (e) {
      Logger.error('[ContributorService] Failed to consume AI credit', e);
      return false;
    }
  }
}

export const contributorService = new ContributorService();
