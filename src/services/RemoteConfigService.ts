import remoteConfig from '@react-native-firebase/remote-config';
import { Logger } from '../utils/logger';
import { Q } from '@nozbe/watermelondb';
import { database } from '../database';
import { SubscriptionHelper } from '../utils/SubscriptionHelper';
import AiScan from '../database/models/AiScan';
import auth from '@react-native-firebase/auth';

class RemoteConfigService {
  private initialized = false;

  async initialize() {
    if (this.initialized) return;

    try {
      // Set default values before fetching
      await remoteConfig().setDefaults({
        free_ai_limit: 3,
        pro_ai_limit: 100,
        pro_daily_limit: 10,
        ai_scan_enabled: true,
        show_upgrade_modal: true,
      });

      // Configure fetch interval
      await remoteConfig().setConfigSettings({
        minimumFetchIntervalMillis: __DEV__ ? 0 : 3600000, // 0 for dev, 1 hour for prod
      });

      // Fetch and activate configs
      await remoteConfig().fetchAndActivate();
      this.initialized = true;
      Logger.log('[RemoteConfig] Initialized successfully');
    } catch (error) {
      Logger.error('[RemoteConfig] Initialization failed:', error);
    }
  }

  getFreeAiLimit(): number {
    return remoteConfig().getNumber('free_ai_limit');
  }

  getProAiLimit(): number {
    return remoteConfig().getNumber('pro_ai_limit');
  }

  getProDailyLimit(): number {
    return remoteConfig().getNumber('pro_daily_limit');
  }

  isAiScanEnabled(): boolean {
    return remoteConfig().getBoolean('ai_scan_enabled');
  }

  shouldShowUpgradeModal(): boolean {
    return remoteConfig().getBoolean('show_upgrade_modal');
  }

  async checkAiLimitAccess(): Promise<{ allowed: boolean; reason?: 'disabled' | 'limit_reached'; showModal?: boolean }> {
    await this.initialize();

    if (!this.isAiScanEnabled()) {
      return { allowed: false, reason: 'disabled' };
    }

    const isPro = SubscriptionHelper.isPro();

    if (isPro) {
      const proDailyLimit = this.getProDailyLimit();
      const today = new Date().toISOString().split('T')[0];
      const todayCount = await database.get('ai_scans').query(Q.where('date', today)).fetchCount();
      if (todayCount >= proDailyLimit) {
        return { allowed: false, reason: 'limit_reached', showModal: false };
      }
    } else {
      const { contributorService } = require('./ContributorService');
      const aiCredits = await contributorService.getAiCredits();
      if (aiCredits <= 0) {
        return { allowed: false, reason: 'limit_reached', showModal: this.shouldShowUpgradeModal() };
      }
    }

    return { allowed: true };
  }

  async logAiScan(scanType: 'camera' | 'text' | 'activity'): Promise<void> {
    try {
      const uid = auth().currentUser?.uid || 'guest';
      const today = new Date().toISOString().split('T')[0];
      
      const isPro = SubscriptionHelper.isPro();
      if (!isPro) {
        const { contributorService } = require('./ContributorService');
        await contributorService.consumeAiCredit(1);
      }

      await database.write(async () => {
        await database.get<AiScan>('ai_scans').create(record => {
          record.userId = uid;
          record.date = today;
          // record.scanType = scanType; (Requires schema update)
        });
      });
      Logger.log(`[RemoteConfig] Logged AI Scan of type ${scanType}`);
    } catch (e) {
      Logger.error('[RemoteConfig] Failed to log AI Scan', e);
    }
  }
}

export default new RemoteConfigService();
