import { InterstitialAd, RewardedAd, AdEventType, RewardedAdEventType, TestIds } from 'react-native-google-mobile-ads';
import { SubscriptionHelper } from '../utils/SubscriptionHelper';

// Use test IDs during development. Replace with real IDs via ENV or config for production.
const interstitialAdUnitId = __DEV__ ? TestIds.INTERSTITIAL : 'ca-app-pub-4230500113788830/6583996935';
const rewardedAdUnitId = __DEV__ ? TestIds.REWARDED : 'ca-app-pub-4230500113788830/2601579384';

// Banner ad unit for UI
export const bannerAdUnitId = __DEV__ ? TestIds.BANNER : 'ca-app-pub-4230500113788830/2756432568';

class AdService {
  private interstitial: InterstitialAd | null = null;
  private rewarded: RewardedAd | null = null;
  
  private isInterstitialLoaded = false;
  private isRewardedLoaded = false;

  constructor() {
    this.initInterstitial();
    this.initRewarded();
  }

  private initInterstitial() {
    if (SubscriptionHelper.isPro()) return;
    
    this.interstitial = InterstitialAd.createForAdRequest(interstitialAdUnitId);

    this.interstitial.addAdEventListener(AdEventType.LOADED, () => {
      this.isInterstitialLoaded = true;
    });

    this.interstitial.addAdEventListener(AdEventType.CLOSED, () => {
      this.isInterstitialLoaded = false;
      // Preload next ad
      this.interstitial?.load();
    });

    // Start loading the first ad
    this.interstitial.load();
  }

  private initRewarded() {
    if (SubscriptionHelper.isPro()) return;

    this.rewarded = RewardedAd.createForAdRequest(rewardedAdUnitId);

    this.rewarded.addAdEventListener(RewardedAdEventType.LOADED, () => {
      this.isRewardedLoaded = true;
    });

    this.rewarded.addAdEventListener(AdEventType.CLOSED, () => {
      this.isRewardedLoaded = false;
      // Preload next ad
      this.rewarded?.load();
    });

    // Start loading the first ad
    this.rewarded.load();
  }

  public showInterstitial(onAdClosedOrFailed?: () => void) {
    if (SubscriptionHelper.isPro()) {
      if (onAdClosedOrFailed) onAdClosedOrFailed();
      return;
    }

    if (this.isInterstitialLoaded && this.interstitial) {
      // Attach a temporary listener for this specific show request
      const unsubscribe = this.interstitial.addAdEventListener(AdEventType.CLOSED, () => {
        unsubscribe();
        if (onAdClosedOrFailed) onAdClosedOrFailed();
      });

      this.interstitial.show();
    } else {
      // If not loaded, don't block the user
      if (onAdClosedOrFailed) onAdClosedOrFailed();
      // Try to load it for next time
      this.interstitial?.load();
    }
  }

  public showRewarded(onEarnedReward: () => void, onAdClosedOrFailed?: () => void) {
    if (SubscriptionHelper.isPro()) {
      onEarnedReward();
      if (onAdClosedOrFailed) onAdClosedOrFailed();
      return;
    }

    if (this.isRewardedLoaded && this.rewarded) {
      let rewardEarned = false;

      const unsubscribeEarned = this.rewarded.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        rewardEarned = true;
        onEarnedReward();
      });

      const unsubscribeClosed = this.rewarded.addAdEventListener(AdEventType.CLOSED, () => {
        unsubscribeEarned();
        unsubscribeClosed();
        if (onAdClosedOrFailed) onAdClosedOrFailed();
      });

      this.rewarded.show();
    } else {
      // If not loaded, we can either grant the reward automatically (to not block) or fail gracefully
      console.warn('Rewarded ad not ready yet.');
      if (onAdClosedOrFailed) onAdClosedOrFailed();
      this.rewarded?.load();
    }
  }
}

// Export a singleton instance
export const adService = new AdService();
