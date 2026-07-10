/**
 * @format
 */
import 'react-native-reanimated'; // 🚨 MUST BE THE VERY FIRST LINE
import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import messaging from '@react-native-firebase/messaging';

import notifee, { EventType, TriggerType, AndroidImportance } from '@notifee/react-native';
import { logWaterDrink } from './src/features/home/tracker/services/trackerService';

// Initialize i18n
import './src/i18n';

// Register background event handler for Notifee
notifee.onBackgroundEvent(async ({ type, detail }) => {
  console.log('[notifee] Background event received', type, detail?.pressAction?.id);

  if (type === EventType.DELIVERED && detail.notification?.data?.repeatMode === 'weekdays') {
    const day = new Date().getDay();
    if (day === 0 || day === 6) {
      // It's Sunday(0) or Saturday(6) and user only wants weekday reminders.
      if (detail.notification?.id) {
        await notifee.cancelNotification(detail.notification.id);
      }
      return;
    }
  }

  if (type === EventType.ACTION_PRESS && detail.pressAction) {
    if (detail.pressAction.id === 'drink-now') {
      // Log a standard glass of water (250ml)
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      await logWaterDrink(250, timeStr);
      console.log('Water logged from notification!');
      
      if (detail.notification?.id) {
        await notifee.cancelNotification(detail.notification.id);
      }
    } else if (detail.pressAction.id === 'snooze') {
      // Schedule snooze for 10 minutes
      const trigger = {
        type: TriggerType.TIMESTAMP,
        timestamp: Date.now() + 10 * 60 * 1000,
        alarmManager: { allowWhileIdle: true },
      };
      await notifee.createTriggerNotification({
        title: '💧 Snoozed: Hydration Time!',
        body: 'It has been 10 minutes. Time to drink a glass of water.',
        android: {
          channelId: detail.notification?.android?.channelId || 'water_reminders_default',
          importance: AndroidImportance.HIGH,
        }
      }, trigger);
      console.log('Snooze scheduled for 10 mins!');
      
      if (detail.notification?.id) {
        await notifee.cancelNotification(detail.notification.id);
      }
    }
  }
});

// Register background handler for Firebase Messaging
messaging().setBackgroundMessageHandler(async remoteMessage => {
  console.log('[FCM] Message handled in the background!', remoteMessage);
});

AppRegistry.registerComponent(appName, () => App);
