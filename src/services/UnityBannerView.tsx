/**
 * UnityBannerView.tsx
 * Separate .tsx file so JSX compiles correctly.
 * Import from here instead of UnityAdsService.
 *
 * To swap to AdMob later, replace the return value with:
 *   import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
 *   <BannerAd unitId={...} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />
 */
import React from 'react';
import { View, Text, StyleSheet, NativeModules, Platform } from 'react-native';
import { SubscriptionHelper } from '../utils/SubscriptionHelper';

const isBridgeAvailable = !!NativeModules.UnityAdsBridge && Platform.OS === 'android';

export const UnityBannerView: React.FC = () => {
  if (SubscriptionHelper.isPro()) return null;
  if (!isBridgeAvailable) return null;

  // When native bridge is wired, replace with:
  // const NativeUnityBanner = requireNativeComponent<{ placementId: string }>('UnityAdsBannerView');
  // return <NativeUnityBanner placementId="Banner_Android" style={s.banner} />;

  return (
    <View style={s.banner}>
      <Text style={s.label}>Ad</Text>
    </View>
  );
};

const s = StyleSheet.create({
  banner: {
    height: 50,
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  label: { color: '#999', fontSize: 12 },
});
