import AsyncStorage from '@react-native-async-storage/async-storage';
import analytics from '@react-native-firebase/analytics';
import InAppReview from 'react-native-in-app-review';
import { useReviewStore } from '../store/reviewStore';
import { Logger } from '../utils/logger';

const LAST_REVIEW_PROMPT_DATE_KEY = 'lastReviewPromptDate';
const HAS_REQUESTED_REVIEW_KEY = 'hasRequestedReview';
const DAYS_30_IN_MS = 30 * 24 * 60 * 60 * 1000;

export class ReviewService {
  /**
   * Checks conditions and triggers the review modal if appropriate.
   * Call this AFTER a successful action (like scanning food).
   */
  static triggerSmartReview(actionName: string) {
    // Wait 2.5 seconds before popping up so we don't interrupt the user's immediate flow
    setTimeout(async () => {
      try {
        if (await this.shouldShowReviewPrompt()) {
          Logger.info(`[ReviewService] Triggering review prompt after action: ${actionName}`);
          useReviewStore.getState().showReviewModal();
          await this.markReviewPromptShown();
          await analytics().logEvent('review_prompt_shown', { trigger_action: actionName });
        }
      } catch (error) {
        Logger.error('[ReviewService] Error triggering smart review:', error);
      }
    }, 2500);
  }

  /**
   * Evaluates if the review prompt should be shown.
   */
  static async shouldShowReviewPrompt(): Promise<boolean> {
    try {
      const hasRequested = await AsyncStorage.getItem(HAS_REQUESTED_REVIEW_KEY);
      if (hasRequested === 'true') {
        return false; // Already requested review
      }

      const lastPromptStr = await AsyncStorage.getItem(LAST_REVIEW_PROMPT_DATE_KEY);
      if (lastPromptStr) {
        const lastPromptDate = new Date(lastPromptStr).getTime();
        const now = new Date().getTime();
        if (now - lastPromptDate < DAYS_30_IN_MS) {
          return false; // Less than 30 days since last prompt
        }
      }

      return true;
    } catch (error) {
      Logger.error('[ReviewService] Error checking review conditions:', error);
      return false;
    }
  }

  /**
   * Mark that the prompt was shown (updates the 30-day cooldown).
   */
  static async markReviewPromptShown() {
    try {
      await AsyncStorage.setItem(LAST_REVIEW_PROMPT_DATE_KEY, new Date().toISOString());
    } catch (error) {
      Logger.error('[ReviewService] Error marking review prompt shown:', error);
    }
  }

  /**
   * Calls the actual Google Play / App Store In-App Review API.
   */
  static async requestReview() {
    try {
      await analytics().logEvent('review_requested');
      await AsyncStorage.setItem(HAS_REQUESTED_REVIEW_KEY, 'true');
      
      if (InAppReview.isAvailable()) {
        const hasFlowFinishedSuccessfully = await InAppReview.RequestInAppReview();
        Logger.info('[ReviewService] In-App Review flow finished:', hasFlowFinishedSuccessfully);
      } else {
        Logger.info('[ReviewService] In-App Review not available on this device');
      }
    } catch (error) {
      Logger.error('[ReviewService] Error requesting in-app review:', error);
    }
  }
}
