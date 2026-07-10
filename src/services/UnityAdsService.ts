/**
 * UnityAdsService.ts
 *
 * Abstraction layer for Unity Ads (playable / interstitial / rewarded / banner).
 * Game ID  : 6113282 (Android)
 *
 * Ad Unit IDs:
 *   Interstitial : Interstitial_Android
 *   Rewarded     : Rewarded_Android
 *   Banner       : Banner_Android
 *
 * HOW TO SWAP TO ADMOB LATER
 * ─────────────────────────────────────────────────────────────────────────────
 * This file exposes the same interface as AdService.ts (showInterstitial,
 * showRewarded, showBanner). To migrate, just replace the implementation
 * inside each method with AdMob calls — no other file needs to change.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * NATIVE SETUP REQUIRED (Android):
 * 1. Add Unity Ads SDK to android/app/build.gradle:
 *      implementation 'com.unity3d.ads:unity-ads:4.12.2'
 * 2. Add to AndroidManifest.xml inside <application>:
 *      <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID"
 *                 android:value="ca-app-pub-XXXXXXXX~XXXXXXXX"/>
 * 3. In your MainApplication.java / MainApplication.kt, call:
 *      UnityAds.initialize(this, "6113282", false);
 *    or use the bridge module below.
 *
 * BRIDGE MODULE:
 * A lightweight NativeModule (UnityAdsBridge) is expected to expose:
 *   - initialize(gameId: string, testMode: boolean)
 *   - load(placementId: string)
 *   - show(placementId: string)
 *   - isLoaded(placementId: string): Promise<boolean>
 *   - Events: 'UnityAdsLoaded', 'UnityAdsClosed', 'UnityAdsRewardEarned', 'UnityAdsError'
 *
 * Until the native bridge is wired, the service degrades gracefully:
 * all methods are no-ops and callbacks fire immediately.
 */

import { NativeModules, NativeEventEmitter, Platform } from 'react-native';
import { SubscriptionHelper } from '../utils/SubscriptionHelper';

// ── Config ────────────────────────────────────────────────────────────────────
const UNITY_GAME_ID = '6113282';
const TEST_MODE = __DEV__; // auto-enable test mode in dev builds

const PLACEMENT_IDS = {
  interstitial: 'Interstitial_Android',
  rewarded:     'Rewarded_Android',
  banner:       'Banner_Android',
} as const;

type PlacementId = typeof PLACEMENT_IDS[keyof typeof PLACEMENT_IDS];

// ── NativeModule bridge (optional — degrades gracefully if absent) ─────────────
const UnityAdsBridge = NativeModules.UnityAdsBridge as {
  initialize: (gameId: string, testMode: boolean) => void;
  load: (placementId: string) => void;
  show: (placementId: string) => void;
  isLoaded: (placementId: string) => Promise<boolean>;
} | null;

const isBridgeAvailable = !!UnityAdsBridge && Platform.OS === 'android';

// ── Loaded state tracker ───────────────────────────────────────────────────────
const loadedPlacements = new Set<string>();

// ── Event emitter (listens to native events from UnityAdsBridge) ───────────────
let emitter: NativeEventEmitter | null = null;
const listeners: (() => void)[] = [];

function setupEventEmitter() {
  if (!isBridgeAvailable || emitter) return;

  // React Native requires the module to be an EventEmitter on the native side
  try {
    emitter = new NativeEventEmitter(NativeModules.UnityAdsBridge);

    listeners.push(
      emitter.addListener('UnityAdsLoaded', (placementId: string) => {
        loadedPlacements.add(placementId);
      }).remove,

      emitter.addListener('UnityAdsClosed', (placementId: string) => {
        loadedPlacements.delete(placementId);
        // Preload next ad automatically
        unityAdsService.preload(placementId as PlacementId);
      }).remove,

      emitter.addListener('UnityAdsError', ({ placementId, error }: { placementId: string; error: string }) => {
        console.warn(`[UnityAds] Error for ${placementId}:`, error);
        loadedPlacements.delete(placementId);
      }).remove,
    );
  } catch (e) {
    console.warn('[UnityAds] Could not set up event emitter:', e);
  }
}

// ── Service class ─────────────────────────────────────────────────────────────
class UnityAdsService {
  private initialized = false;

  /** Call once at app start (e.g. in App.tsx) */
  initialize(): void {
    if (this.initialized || !isBridgeAvailable) return;
    try {
      UnityAdsBridge!.initialize(UNITY_GAME_ID, TEST_MODE);
      setupEventEmitter();
      // Preload all placements after init
      setTimeout(() => {
        this.preload('Interstitial_Android');
        this.preload('Rewarded_Android');
      }, 2000);
      this.initialized = true;
    } catch (e) {
      console.warn('[UnityAds] initialize failed:', e);
    }
  }

  /** Preload a placement so it is ready to show immediately */
  preload(placementId: PlacementId): void {
    if (!isBridgeAvailable || SubscriptionHelper.isPro()) return;
    try {
      UnityAdsBridge!.load(placementId);
    } catch (e) {
      console.warn('[UnityAds] preload failed:', e);
    }
  }

  /** Check if a placement is loaded */
  isLoaded(placementId: PlacementId): boolean {
    return loadedPlacements.has(placementId);
  }

  /**
   * Show an interstitial (or playable) ad.
   * Fires onComplete immediately if ad not ready or user is Pro.
   */
  showInterstitial(onComplete?: () => void): void {
    if (SubscriptionHelper.isPro()) {
      onComplete?.();
      return;
    }

    if (!isBridgeAvailable || !this.isLoaded(PLACEMENT_IDS.interstitial)) {
      // Degrade gracefully: don't block the user
      onComplete?.();
      this.preload(PLACEMENT_IDS.interstitial);
      return;
    }

    // Listen for close event once
    const closeListener = emitter?.addListener('UnityAdsClosed', (pid: string) => {
      if (pid === PLACEMENT_IDS.interstitial) {
        closeListener?.remove();
        onComplete?.();
      }
    });

    try {
      UnityAdsBridge!.show(PLACEMENT_IDS.interstitial);
    } catch (e) {
      console.warn('[UnityAds] show interstitial failed:', e);
      closeListener?.remove();
      onComplete?.();
    }
  }

  /**
   * Show a rewarded ad (user watches to earn a benefit).
   * Fires onEarned only when the user completes the ad.
   */
  showRewarded(onEarned: () => void, onComplete?: () => void): void {
    if (SubscriptionHelper.isPro()) {
      onEarned();
      onComplete?.();
      return;
    }

    if (!isBridgeAvailable || !this.isLoaded(PLACEMENT_IDS.rewarded)) {
      console.warn('[UnityAds] Rewarded ad not ready.');
      onComplete?.();
      this.preload(PLACEMENT_IDS.rewarded);
      return;
    }

    let earned = false;

    const rewardListener = emitter?.addListener('UnityAdsRewardEarned', (pid: string) => {
      if (pid === PLACEMENT_IDS.rewarded) {
        earned = true;
        onEarned();
      }
    });

    const closeListener = emitter?.addListener('UnityAdsClosed', (pid: string) => {
      if (pid === PLACEMENT_IDS.rewarded) {
        rewardListener?.remove();
        closeListener?.remove();
        onComplete?.();
      }
    });

    try {
      UnityAdsBridge!.show(PLACEMENT_IDS.rewarded);
    } catch (e) {
      console.warn('[UnityAds] show rewarded failed:', e);
      rewardListener?.remove();
      closeListener?.remove();
      onComplete?.();
    }
  }

  /**
   * Returns the Banner placement ID for use with a native banner view.
   * The actual banner view must be rendered using a native component
   * (UnityAdsBannerView) linked to this placement ID.
   *
   * Usage in JSX:
   *   import { UnityBannerView } from '../services/UnityAdsService';
   *   <UnityBannerView />
   */
  get bannerPlacementId(): string {
    return PLACEMENT_IDS.banner;
  }

  get gameId(): string {
    return UNITY_GAME_ID;
  }

  get isAvailable(): boolean {
    return isBridgeAvailable;
  }
}

// ── Singleton ─────────────────────────────────────────────────────────────────
export const unityAdsService = new UnityAdsService();

// ── Banner view is in a separate .tsx file (JSX can't live in .ts) ────────────
// Import it from there:  import { UnityBannerView } from './UnityBannerView';
