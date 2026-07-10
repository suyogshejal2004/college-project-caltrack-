/**
 * UpdateService.ts
 *
 * Manages in-app update checks via Firebase Remote Config.
 *
 * Firebase Remote Config keys to set in the console:
 * ┌─────────────────────────────┬───────────────────────────────────────────────┐
 * │ Key                         │ Example Value                                 │
 * ├─────────────────────────────┼───────────────────────────────────────────────┤
 * │ latest_version_code         │ 2   (integer — your new versionCode)          │
 * │ latest_version_name         │ "1.1.0"                                       │
 * │ force_after_days            │ 5   (days of "remind later" before force)     │
 * │ update_message              │ "Bug fixes and performance improvements 🚀"   │
 * │ update_whats_new            │ "• Water tracker improvements\n• Faster app"  │
 * │ play_store_url              │ "https://play.google.com/store/apps/details?id=com.suyogshejal.caltrack" │
 * └─────────────────────────────┴───────────────────────────────────────────────┘
 *
 * Update flow:
 *  Day 0     → Update available  → show soft dialog (Update Now | Remind Later)
 *  Day 1-4   → User ignored      → show soft dialog again once per day
 *  Day 5+    → Grace expired     → show FORCE dialog (Update Now only, no dismiss)
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking } from 'react-native';
import DeviceInfo from 'react-native-device-info';

// ── Storage keys ───────────────────────────────────────────────────────────────
const KEY_FIRST_REMIND_DATE = '@update:first_remind_ms';
const KEY_LAST_SHOWN_DATE = '@update:last_shown_date'; // YYYY-MM-DD

// ── Config defaults (used when Remote Config fetch fails) ──────────────────────
const DEFAULTS = {
  latest_version_code: 1,
  latest_version_name: '1.0.0',
  force_after_days: 5,
  update_message: 'A new version is available with improvements and bug fixes.',
  update_whats_new: '',
  play_store_url: 'https://play.google.com/store/apps/details?id=com.suyogshejal.caltrack',
};

// ── Current build version (from react-native-device-info) ───────
export const CURRENT_VERSION_CODE = parseInt(DeviceInfo.getBuildNumber(), 10) || 1;
export const CURRENT_VERSION_NAME = DeviceInfo.getVersion() || '1.0.0';

export type UpdateStatus =
  | { type: 'none' }
  | { type: 'soft'; versionName: string; message: string; whatsNew: string; storeUrl: string }
  | { type: 'force'; versionName: string; message: string; whatsNew: string; storeUrl: string };

class UpdateService {
  private cachedStatus: UpdateStatus = { type: 'none' };

  /**
   * Call this once on app start. Returns the update status.
   * Internally handles deduplication (only shows once per day for soft updates).
   */
  async checkForUpdate(): Promise<UpdateStatus> {
    try {
      // ── 1. Import Remote Config lazily (safe if package not yet installed) ──
      let remoteConfig: any;
      try {
        remoteConfig = require('@react-native-firebase/remote-config').default;
      } catch {
        console.warn('[UpdateService] @react-native-firebase/remote-config not installed. Using defaults.');
        return { type: 'none' };
      }

      const rc = remoteConfig();

      // Set defaults so we always have values even before first fetch
      await rc.setDefaults(DEFAULTS);

      // Cache 1 hour (3600s) — fresh enough, battery-friendly
      await rc.setConfigSettings({ minimumFetchIntervalMillis: 3600 * 1000 });

      // Fetch & activate
      await rc.fetchAndActivate();

      const latestCode = rc.getValue('latest_version_code').asNumber();
      const latestName = rc.getValue('latest_version_name').asString();
      const forceAfterDays = rc.getValue('force_after_days').asNumber();
      const message = rc.getValue('update_message').asString();
      const whatsNew = rc.getValue('update_whats_new').asString();
      const storeUrl = rc.getValue('play_store_url').asString();

      // ── 2. No update needed ───────────────────────────────────────────────
      if (latestCode <= CURRENT_VERSION_CODE) {
        this.cachedStatus = { type: 'none' };
        return this.cachedStatus;
      }

      // ── 3. Determine if force update kicks in ─────────────────────────────
      const firstRemindMs = await this._getFirstRemindDate();
      const daysSinceFirstRemind = firstRemindMs
        ? (Date.now() - firstRemindMs) / (1000 * 60 * 60 * 24)
        : 0;

      const isForce = firstRemindMs !== null && daysSinceFirstRemind >= forceAfterDays;

      // ── 4. Dedup: for soft updates, only show once per calendar day ───────
      if (!isForce) {
        const alreadyShownToday = await this._wasShownToday();
        if (alreadyShownToday) {
          this.cachedStatus = { type: 'none' }; // silently skip
          return this.cachedStatus;
        }
      }

      const payload = { versionName: latestName, message, whatsNew, storeUrl };
      this.cachedStatus = isForce
        ? { type: 'force', ...payload }
        : { type: 'soft', ...payload };

      return this.cachedStatus;

    } catch (e) {
      console.warn('[UpdateService] Error checking for update:', e);
      return { type: 'none' };
    }
  }

  /** Call when user dismisses (Remind Later). Records the first-dismiss date. */
  async onRemindLater(): Promise<void> {
    const existing = await AsyncStorage.getItem(KEY_FIRST_REMIND_DATE);
    if (!existing) {
      // First time user clicks Remind Later — start the clock
      await AsyncStorage.setItem(KEY_FIRST_REMIND_DATE, String(Date.now()));
    }
    // Mark today so we don't show again today
    await AsyncStorage.setItem(KEY_LAST_SHOWN_DATE, this._todayStr());
  }

  /** Mark today as shown (call after showing soft dialog) */
  async markShownToday(): Promise<void> {
    await AsyncStorage.setItem(KEY_LAST_SHOWN_DATE, this._todayStr());
  }

  /** Open Play Store */
  openStore(url: string): void {
    Linking.openURL(url).catch(e =>
      console.warn('[UpdateService] Could not open store URL:', e)
    );
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────

  private async _getFirstRemindDate(): Promise<number | null> {
    const val = await AsyncStorage.getItem(KEY_FIRST_REMIND_DATE);
    return val ? Number(val) : null;
  }

  private async _wasShownToday(): Promise<boolean> {
    const last = await AsyncStorage.getItem(KEY_LAST_SHOWN_DATE);
    return last === this._todayStr();
  }

  private _todayStr(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}

export const updateService = new UpdateService();
