/**
 * BatteryOptimizationService.ts
 *
 * Guides users (not forces) to exempt the app from battery optimization.
 * Uses only Linking.openSettings() — zero native dependencies needed.
 */

import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Logger } from '../utils/logger';

const KEY_BATTERY_DISMISSED = '@battery:user_dismissed'; // 'true' if user explicitly hid the tip card

export const BatteryOptimizationService = {

  /**
   * Returns true if the guidance tip card should be shown.
   * Returns false if user has clicked "Got It" (dismissed it forever).
   */
  async shouldShowTip(): Promise<boolean> {
    try {
      const dismissed = await AsyncStorage.getItem(KEY_BATTERY_DISMISSED);
      return dismissed !== 'true';
    } catch {
      return true;
    }
  },

  /**
   * Call when user taps "Open Settings" or the main action button.
   * Opens the app's system settings page where user can manually
   * navigate to Battery → Unrestricted.
   */
  async openSettings(): Promise<void> {
    try {
      await Linking.openSettings();
      Logger.log('[BatteryOpt] Opened app system settings for battery guidance.');
    } catch (e) {
      Logger.error('[BatteryOpt] Could not open app settings:', e);
    }
  },

  /**
   * Call when user dismisses the tip card permanently ("Got It" / "Don't show again").
   */
  async dismiss(): Promise<void> {
    await AsyncStorage.setItem(KEY_BATTERY_DISMISSED, 'true');
    Logger.log('[BatteryOpt] User dismissed battery tip permanently.');
  },

  /** Reset for testing */
  async reset(): Promise<void> {
    await AsyncStorage.removeItem(KEY_BATTERY_DISMISSED);
    Logger.log('[BatteryOpt] State reset.');
  },
};
