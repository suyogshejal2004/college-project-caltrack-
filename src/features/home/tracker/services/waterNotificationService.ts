import notifee, {
  TriggerType, TimeUnit, RepeatFrequency,
  AndroidImportance, AndroidCategory, AndroidVisibility,
} from '@notifee/react-native';
import { SubscriptionHelper } from '../../../../utils/SubscriptionHelper';
import { WaterSettings } from '../store/useWaterSettingsStore';
import { Logger } from '../../../../utils/logger';

// ── Channel IDs ──────────────────────────────────────────────────────────────
const CHANNEL_FULLSCREEN = 'water_fullscreen_pro';

/**
 * Creates the Pro-only fullscreen (alarm-style) notification channel.
 * Must be called before sending any fullscreen notification.
 */
const ensureFullscreenChannel = async () => {
  await notifee.createChannel({
    id: CHANNEL_FULLSCREEN,
    name: 'Water Reminders – Full Screen (Pro)',
    importance: AndroidImportance.HIGH,
    vibration: true,
    sound: 'default',
  });
};

/**
 * Send a one-off fullscreen (alarm-style) water reminder immediately.
 *
 * This is the SAME Android API used by:
 *  - Phone calls (incoming call full-screen UI)
 *  - Clock alarms (alarm screen that wakes the display)
 *
 * When the device screen is OFF:
 *  → Screen wakes up automatically
 *  → Full-screen overlay appears on top of the lock screen
 *  → User sees the water reminder without unlocking
 *
 * Android 14+ note: Requires USE_FULL_SCREEN_INTENT to be granted via
 *  Settings → Apps → CalTrack AI → Special app access → Alarms & reminders
 */
export const sendFullScreenReminder = async (
  title = '💧 Time to hydrate!',
  body = 'You have not logged water in a while. Drink a glass now!',
) => {
  try {
    if (!SubscriptionHelper.isPro()) {
      // Graceful degradation: standard notification for non-Pro
      Logger.log('[WaterNotif] sendFullScreenReminder → non-Pro: sending standard notification.');
      const channelId = 'water_reminders_default';
      await notifee.createChannel({ id: channelId, name: 'Water Reminders', importance: AndroidImportance.HIGH });
      await notifee.displayNotification({
        title,
        body,
        android: { channelId, pressAction: { id: 'default' } },
      });
      return;
    }

    await ensureFullscreenChannel();

    /**
     * fullScreenAction instructs Android to launch the given activity as a
     * full-screen intent — exactly the same mechanism as phone calls & alarms.
     *
     * AndroidCategory.ALARM  → system treats it like an alarm (highest priority)
     * AndroidVisibility.PUBLIC → shows content on the lock screen
     * fullScreenAction.id    → notifee calls this press action when launching full-screen
     */
    const notifId = await notifee.displayNotification({
      title,
      body,
      android: {
        channelId: CHANNEL_FULLSCREEN,
        importance: AndroidImportance.HIGH,
        category: AndroidCategory.ALARM,
        visibility: AndroidVisibility.PUBLIC,
        fullScreenAction: {
          id: 'default',
          // Points to our custom native Activity that shows the branded
          // full-screen water reminder UI (wakes screen, shows over lock screen)
          launchActivity: 'com.suyogshejal.caltrack.FullScreenReminderActivity',
        },
        pressAction: { id: 'default' },
        actions: [
          { title: 'Drank 💧', pressAction: { id: 'drink-now' } },
          { title: 'Snooze ⏰', pressAction: { id: 'snooze' } },
        ],
        // asForegroundService is NOT needed — fullScreenAction handles the wake-up
      },
    });

    Logger.log('[WaterNotif] ✅ Full-screen (alarm-style) reminder sent. notif id:', notifId);
  } catch (error) {
    Logger.error('[WaterNotif] ❌ sendFullScreenReminder error:', error);
  }
};

/**
 * Check if the USE_FULL_SCREEN_INTENT special permission is granted.
 * On Android < 14 this is always granted automatically.
 * On Android 14+ it needs manual approval in "Special app access → Alarms & reminders".
 *
 * Returns: 'granted' | 'denied' | 'unknown'
 */
export const checkFullScreenPermission = async (): Promise<'granted' | 'denied' | 'unknown'> => {
  try {
    const settings = await notifee.getNotificationSettings();
    // notifee exposes android.alarm which maps to the USE_FULL_SCREEN_INTENT/SCHEDULE_EXACT_ALARM group
    const alarm = (settings as any)?.android?.alarm;
    if (alarm === undefined) return 'unknown';   // older notifee / iOS
    return alarm === 1 ? 'granted' : 'denied';   // 1 = AUTHORIZED in notifee enum
  } catch {
    return 'unknown';
  }
};


export const syncWaterReminders = async (settings: WaterSettings) => {
  try {
    // 1. Cancel only water-specific notifications (NOT all notifications!)
    //    cancelAllNotifications() would wipe meal_breakfast, meal_lunch, etc.
    const existingTriggers = await notifee.getTriggerNotificationIds();
    const waterIds = existingTriggers.filter(
      id => id.startsWith('water_static_') || id === 'water_interval'
    );
    for (const id of waterIds) {
      await notifee.cancelNotification(id);
    }
    Logger.log(`Cancelled ${waterIds.length} existing water notifications`);

    if (!settings.remindersEnabled) {
      return;
    }

    // 2. Create Android Channel (Dynamic ID based on ringtone so it updates properly on Android)
    const channelId = `water_reminders_${settings.ringtone}`;
    await notifee.createChannel({
      id: channelId,
      name: 'Water Reminders',
      sound: settings.ringtone !== 'default' ? settings.ringtone : 'default',
      importance: AndroidImportance.HIGH,
      vibration: settings.vibrate,
    });
    Logger.log('Notification channel created/updated:', channelId);

    const notificationDetails = {
      title: settings.customTitle?.trim() || '💧 Time to hydrate!',
      body: settings.customMessage?.trim() || 'Keep up with your daily water goal. Drink a glass of water now.',
      android: {
        channelId,
        pressAction: { id: 'default' },
        actions: [
          {
            title: 'Drank 💧',
            pressAction: { id: 'drink-now' },
          },
          {
            title: 'Snooze ⏰',
            pressAction: { id: 'snooze' },
          },
        ]
      },
    };

    // 3. Interval mode
    if (settings.reminderMode === 'interval') {
      const intervalMinutes = Math.max(15, settings.intervalMinutes); // Notifee min interval is 15 minutes
      
      // We can't strictly limit interval trigger to weekdays via simple IntervalTrigger.
      // But we can check in background if it's a weekday and suppress it, though that's complex.
      // For now, interval just runs every X mins.
      await notifee.createTriggerNotification(
        { ...notificationDetails, id: 'water_interval' },
        {
          type: TriggerType.INTERVAL,
          interval: intervalMinutes,
          timeUnit: TimeUnit.MINUTES,
        },
      );
      Logger.log(`Scheduled interval reminder every ${intervalMinutes} mins`);
    } 
    // 4. Static mode
    else if (settings.reminderMode === 'static' && settings.staticTimes.length > 0) {
      const now = new Date();
      
      for (let i = 0; i < settings.staticTimes.length; i++) {
        const time = settings.staticTimes[i];
        const [hours, minutes] = time.split(':').map(Number);
        
        const triggerDate = new Date();
        triggerDate.setHours(hours, minutes, 0, 0);
        
        // If the time has already passed today, schedule for tomorrow
        if (triggerDate.getTime() <= now.getTime()) {
          triggerDate.setDate(triggerDate.getDate() + 1);
        }

        // If repeat mode is weekdays, we shouldn't trigger on weekends. 
        // We'll just schedule it daily and ignore it in the background handler if it's a weekend.
        // Wait, Notifee doesn't allow simple "Weekday only" repeat. We can schedule individual days.
        // For simplicity, we just use DAILY and add logic to index.js to ignore on weekends.

        await notifee.createTriggerNotification(
          {
            ...notificationDetails,
            id: `water_static_${i}`, // Unique ID per static time
            data: { repeatMode: settings.repeatMode },
          },
          {
            type: TriggerType.TIMESTAMP,
            timestamp: triggerDate.getTime(),
            repeatFrequency: RepeatFrequency.DAILY,
            alarmManager: {
              allowWhileIdle: true,
            },
          }
        );
      }
      Logger.log(`Scheduled ${settings.staticTimes.length} static daily reminders`);
    }

  } catch (error) {
    Logger.error('Error syncing water reminders:', error);
  }
};
