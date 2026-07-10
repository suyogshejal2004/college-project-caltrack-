// ─────────────────────────────────────────────────────────────────────────────
// 🔧 DEV ONLY — Set to `true` to force Pro mode across the entire app for testing.
// Set back to `false` before release. Replace with RevenueCat / native billing later.
// ─────────────────────────────────────────────────────────────────────────────
const DEV_FORCE_PRO = false; // 👈 toggle this

let isUserPremium = false;

import * as RNIap from 'react-native-iap';
import { Platform } from 'react-native';

const itemSKUs = Platform.select({
  android: ['caltrack_premium_monthly', 'caltrack_premium_yearly'],
  ios: [], 
}) || [];

export const SubscriptionHelper = {
  isPro: () => DEV_FORCE_PRO || isUserPremium,

  // Use this to trigger the paywall modal if they click a Pro feature
  requirePro: (action: () => void, showPaywall: () => void) => {
    if (DEV_FORCE_PRO || isUserPremium) {
      action();
    } else {
      showPaywall();
    }
  },

  // Called by RevenueCat / billing SDK when subscription status changes
  setPro: (status: boolean) => {
    isUserPremium = status;
    console.log(`[SubscriptionHelper] Premium Status set to: ${isUserPremium ? 'PRO 👑' : 'FREE'}`);
  },

  // Auto-sync status on app startup
  syncSubscriptionStatus: async () => {
    try {
      await RNIap.initConnection();
      const purchases = await RNIap.getAvailablePurchases();
      let hasPro = false;
      for (const purchase of purchases) {
        if (itemSKUs.includes(purchase.productId)) {
          hasPro = true;
          break;
        }
      }
      isUserPremium = hasPro;
      console.log(`[SubscriptionHelper] Sync complete. Premium: ${isUserPremium ? 'PRO 👑' : 'FREE'}`);
    } catch (err) {
      console.log(`[SubscriptionHelper] Sync failed:`, err);
    }
  },

  // For manual testing without billing SDK
  togglePremiumForTesting: () => {
    isUserPremium = !isUserPremium;
    console.log(`[SubscriptionHelper] Toggled — Premium: ${isUserPremium ? 'PRO 👑' : 'FREE'}`);
  },
};
