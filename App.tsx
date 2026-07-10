import React, { useEffect, useState } from 'react';
import { StatusBar, AppState, AppStateStatus } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// ─── THEME & NAVIGATION ──────────────────────────────────────────
import { ThemeProvider } from './src/theme/ThemeContext';
import RootNav from './src/navigation/RootNav';

// ─── IN-APP UPDATE ───────────────────────────────────────────────
import { updateService, UpdateStatus } from './src/services/UpdateService';
import UpdateModal from './src/services/UpdateModal';
import { CustomToast } from './src/components/CustomToast';

// ─── FIREBASE & NOTIFICATIONS ────────────────────────────────────
import auth from '@react-native-firebase/auth';
import { notificationService } from './src/services/NotificationService';
import { syncAppRemindersFromStore } from './src/features/home/profile/services/appNotificationService';

// ─── SHAKE TO REPORT ─────────────────────────────────────────────
import { ShakeReporterProvider } from './src/contexts/ShakeReporterContext';

const App = () => {
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>({ type: 'none' });

  useEffect(() => {
    // Check for update on every cold launch (non-blocking)
    updateService.checkForUpdate().then(status => {
      setUpdateStatus(status);
      if (status.type !== 'none') {
        updateService.markShownToday();
      }
    });

    // ── Sync Subscriptions in background ──
    import('./src/utils/SubscriptionHelper').then(({ SubscriptionHelper }) => {
      SubscriptionHelper.syncSubscriptionStatus();
    });

    // FCM Notification Setup
    const setupNotifications = async () => {
      const hasPermission = await notificationService.requestUserPermission();
      if (hasPermission) {
        notificationService.getFCMToken();
      }
    };

    let unsubscribeFCM: (() => void) | undefined;
    const unsubscribeAuth = auth().onAuthStateChanged(user => {
      if (user) {
        setupNotifications();
        unsubscribeFCM = notificationService.setupListeners();
      } else {
        if (unsubscribeFCM) {
          unsubscribeFCM();
          unsubscribeFCM = undefined;
        }
      }
    });

    // ── Timezone resilience: re-sync meal/summary triggers every foreground ──
    const appStateSubscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        syncAppRemindersFromStore().catch(() => {});
      }
    });

    // Initial sync on cold launch
    syncAppRemindersFromStore().catch(() => {});

    return () => {
      unsubscribeAuth();
      if (unsubscribeFCM) {
        unsubscribeFCM();
      }
      appStateSubscription.remove();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ShakeReporterProvider>
          <StatusBar translucent backgroundColor="transparent" barStyle="default" />
          <RootNav />
          <UpdateModal
            status={updateStatus}
            onDismiss={() => setUpdateStatus({ type: 'none' })}
          />
          <CustomToast />
        </ShakeReporterProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
};

export default App;